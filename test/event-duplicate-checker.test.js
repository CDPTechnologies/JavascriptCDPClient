/**
 * Event Duplicate Checker Tests
 *
 * These tests verify:
 * 1. Outside a history replay, every event goes to every event listener of a node, in the order the server sent it,
 *    but the server's inactivity resend of the last event it sent for the node's own subscription
 * 2. In the replay window after an event subscription request with a starting time, a listener that asked for
 *    history gets each event new to it once, and the other listeners each event new to the node
 * 3. Alarm reprises, which keep the timestamp of the alarm's latest event, are passed on without growing the checker
 */

global.WebSocket = require('ws');
const Long = require('protobufjs').util.Long;
const studio = require('../index');
const fakeData = require('./fakeData');

const { internal } = studio;
const {
  FakeTransport,
  createHelloMessage,
  createSystemStructureResponse,
  createEventResponse,
  createMockWebSocketFactory
} = fakeData;

const { Place, FOLLOWING_NUMBER_RANGE: FollowingNumberRange } = internal.EventDuplicateChecker;
const ReplayWindowMs = internal.EVENT_REPLAY_WINDOW_MS;
const ReplayWindowAfterReplayedEventMs = internal.EVENT_REPLAY_WINDOW_AFTER_REPLAYED_EVENT_MS;
const Second = 1e9; // in event timestamps, which are in nanoseconds
const SecondMs = 1000; // in the local time of the replay window, which is in milliseconds
const LastEventNumber = 0x0fffffff; // CDP numbers events from 1 up to this, then from 1 again
const HalfNumberRange = LastEventNumber >>> 1;
const AlarmSet = 1;
const AlarmClr = 2;
const AlarmAck = 4;
const AlarmReprise = 64;
const ErrorSet = 1;
const ErrorUnacked = 4;

function event(senderHandle, eventNumber, timestamp, code = 0) {
  return {
    id: senderHandle * 2 ** 32 + eventNumber,
    sender: 'App.Sender' + senderHandle,
    code,
    status: 0,
    timestamp
  };
}

function reprise(senderHandle, eventNumber, timestamp) {
  return event(senderHandle, eventNumber, timestamp, AlarmSet | AlarmReprise);
}

function clearOnSourceDisconnect(senderHandle, eventNumber, timestamp) {
  return event(senderHandle, eventNumber, timestamp, AlarmClr | AlarmAck | AlarmReprise);
}

function withSender(sender, e) {
  return { ...e, sender };
}

/** Returns event eventNumber of application handle 7, reported by sender at timestamp. */
function alarmEvent(eventNumber, timestamp, sender = 'App.Node.Alarm') {
  return { id: 7 * 2 ** 32 + eventNumber, sender, code: 0, status: 0, timestamp };
}

function asLong(e) {
  return { ...e, id: Long.fromNumber(e.id, true), timestamp: Long.fromNumber(e.timestamp, true) };
}

function notifiedSenderCount(checker) {
  let count = 0;
  checker.notifiedSenders.forEach(sendersWithHandle => { count += sendersWithHandle.size; });
  return count;
}

/** Passes the event on if it is new, as a listener's checker does in a replay window. */
function isAlreadyNotified(checker, e) {
  if (checker.place(e) !== Place.New)
    return true;
  checker.notified(e);
  return false;
}

// protobufjs decodes uint64 as Long when the long module is available, else as number
describe.each([
  ['number', e => e],
  ['Long', asLong]
])('EventDuplicateChecker with %s ids and timestamps', (name, decoded) => {
  let checker;
  const notified = e => isAlreadyNotified(checker, decoded(e));
  const place = e => checker.place(decoded(e));

  beforeEach(() => {
    checker = new internal.EventDuplicateChecker();
  });

  test('same event second time is rejected', () => {
    expect(notified(event(7, 1, Second))).toBe(false);
    expect(notified(event(7, 1, Second))).toBe(true); // e.g. the server's inactivity resend
  });

  test('events with same timestamp are accepted and second time rejected', () => {
    expect(notified(event(7, 1, Second))).toBe(false);
    expect(notified(event(7, 2, Second))).toBe(false);

    expect(notified(event(7, 1, Second))).toBe(true);
    expect(notified(event(7, 2, Second))).toBe(true);
  });

  test('history replayed to existing listener is rejected', () => {
    for (let number = 1; number <= 5; ++number)
      expect(notified(event(7, number, number * Second))).toBe(false);

    for (let number = 1; number <= 5; ++number) // another listener of the node asked for history
      expect(notified(event(7, number, number * Second))).toBe(true);
    expect(notified(event(7, 6, 6 * Second))).toBe(false);
  });

  test('history in sender order is accepted', () => {
    // the server replays history sorted by sender handle, then by event number
    expect(notified(event(3, 20, 2 * Second))).toBe(false);
    expect(notified(event(3, 40, 4 * Second))).toBe(false);
    expect(notified(event(5, 10, 1 * Second))).toBe(false);
    expect(notified(event(5, 30, 3 * Second))).toBe(false);
    expect(notifiedSenderCount(checker)).toBe(2);
  });

  test('events missed during outage are accepted from replay', () => {
    // senders 3 and 5 are in one application, which numbers their events
    expect(notified(event(3, 1, 1 * Second))).toBe(false);
    expect(notified(event(5, 2, 2 * Second))).toBe(false);
    expect(notified(event(3, 3, 3 * Second))).toBe(false);

    expect(notified(event(3, 1, 1 * Second))).toBe(true); // replay after the subscription was renewed
    expect(notified(event(3, 3, 3 * Second))).toBe(true);
    expect(notified(event(3, 5, 5 * Second))).toBe(false);
    expect(notified(event(5, 2, 2 * Second))).toBe(true);
    expect(notified(event(5, 4, 4 * Second))).toBe(false);
  });

  test('reprises of standing alarm are accepted without growth', () => {
    const alarmTimestamp = Second;
    expect(notified(event(7, 1, alarmTimestamp, AlarmSet))).toBe(false);

    for (let repriseNumber = 2; repriseNumber <= 100; ++repriseNumber)
      expect(notified(reprise(7, repriseNumber, alarmTimestamp))).toBe(false);
    expect(notifiedSenderCount(checker)).toBe(1);
  });

  test('reprise sent again is rejected', () => {
    expect(notified(event(7, 1, Second, AlarmSet))).toBe(false);
    expect(notified(reprise(7, 2, Second))).toBe(false);
    expect(notified(reprise(7, 2, Second))).toBe(true);
  });

  test('reprise older than latest reprise is rejected', () => {
    expect(notified(event(7, 1, Second, AlarmSet))).toBe(false);
    expect(notified(reprise(7, 3, Second))).toBe(false);
    expect(notified(reprise(7, 2, Second))).toBe(true);
  });

  test('replayed reprise after alarm clear and ack is rejected', () => {
    const set = event(7, 1, Second, AlarmSet);
    const setReprise = reprise(7, 2, Second);
    const clear = event(7, 3, 20 * Second, AlarmClr);
    const ack = event(7, 4, 40 * Second, AlarmAck);
    expect(notified(set)).toBe(false);
    expect(notified(setReprise)).toBe(false);
    expect(notified(clear)).toBe(false);
    expect(notified(ack)).toBe(false);

    expect(notified(set)).toBe(true); // another listener of the node asked for history
    expect(notified(setReprise)).toBe(true);
    expect(notified(clear)).toBe(true);
    expect(notified(ack)).toBe(true);
  });

  test('reprise older than events of other senders is accepted', () => {
    const alarmTimestamp = Second;
    expect(notified(event(7, 1, alarmTimestamp, AlarmSet))).toBe(false);
    expect(notified(event(8, 2, 3600 * Second))).toBe(false);

    expect(notified(reprise(7, 3, alarmTimestamp))).toBe(false);
  });

  test('reprises of alarms sharing sender handle are accepted', () => {
    // e.g. OPC UA alarms forwarded by one node, with its handle
    const alarmA = 'App.Node.AlarmA';
    const alarmB = 'App.Node.AlarmB';
    const alarmATimestamp = Second;
    const alarmBTimestamp = 10 * Second;
    expect(notified(withSender(alarmA, event(7, 1, alarmATimestamp, AlarmSet)))).toBe(false);
    expect(notified(withSender(alarmB, event(7, 2, alarmBTimestamp, AlarmSet)))).toBe(false);

    expect(notified(withSender(alarmA, reprise(7, 3, alarmATimestamp)))).toBe(false);
    expect(notified(withSender(alarmB, reprise(7, 4, alarmBTimestamp)))).toBe(false);
    expect(notified(withSender(alarmA, reprise(7, 3, alarmATimestamp)))).toBe(true);
    expect(notifiedSenderCount(checker)).toBe(2);
  });

  test('replay of alarms sharing sender handle across wrap is accepted', () => {
    const setA = withSender('App.Node.AlarmA', event(7, LastEventNumber - 1, Second, AlarmSet));
    const setB = withSender('App.Node.AlarmB', event(7, LastEventNumber, 2 * Second, AlarmSet));
    const clearA = withSender('App.Node.AlarmA', event(7, 2, 3 * Second, AlarmClr));
    expect(notified(setA)).toBe(false);
    expect(notified(setB)).toBe(false);
    expect(notified(clearA)).toBe(false);
    expect(notified(setB)).toBe(true);
  });

  test('latest event of alarm sharing sender handle in replay split at wrap is accepted', () => {
    // the replay's events from after the wrap came first
    const clearA = withSender('App.Node.AlarmA', event(7, 2, 3 * Second, AlarmClr));
    const setA = withSender('App.Node.AlarmA', event(7, LastEventNumber - 1, Second, AlarmSet));
    const setB = withSender('App.Node.AlarmB', event(7, LastEventNumber, 2 * Second, AlarmSet));
    expect(notified(clearA)).toBe(false);
    expect(notified(setA)).toBe(true); // older history of alarm A
    expect(notified(setB)).toBe(false);
  });

  test('replayed alarm event after its reprises is rejected', () => {
    const alarmTimestamp = Second;
    const set = event(7, 5, alarmTimestamp, AlarmSet);
    expect(notified(set)).toBe(false);
    expect(notified(reprise(7, 6, alarmTimestamp))).toBe(false);

    expect(notified(set)).toBe(true); // another listener of the node asked for history
    expect(notified(reprise(7, 7, alarmTimestamp))).toBe(false);
  });

  test('alarm event sent again after clear on source disconnect is accepted', () => {
    // an OPC UA source clears its alarms with reprises when it disconnects
    const alarmTimestamp = Second;
    const set = event(7, 10, alarmTimestamp, AlarmSet);
    const setReprise = reprise(7, 20, alarmTimestamp);
    const clear = clearOnSourceDisconnect(7, 30, alarmTimestamp);
    const setAfterReconnect = event(7, 40, alarmTimestamp, AlarmSet);
    expect(notified(set)).toBe(false);
    expect(notified(setReprise)).toBe(false);
    expect(notified(clear)).toBe(false);
    expect(notified(setAfterReconnect)).toBe(false);

    expect(notified(set)).toBe(true); // another listener of the node asked for history
    expect(notified(setReprise)).toBe(true);
    expect(notified(clear)).toBe(true);
    expect(notified(setAfterReconnect)).toBe(true);
  });

  test('replayed alarm event after clear on source disconnect is rejected', () => {
    const alarmTimestamp = Second;
    const set = event(7, 10, alarmTimestamp, AlarmSet);
    expect(notified(set)).toBe(false);
    expect(notified(reprise(7, 20, alarmTimestamp))).toBe(false);
    expect(notified(clearOnSourceDisconnect(7, 30, alarmTimestamp))).toBe(false);

    expect(notified(set)).toBe(true); // another listener of the node asked for history
  });

  test('replay of alarm set and cleared within one timestamp is rejected', () => {
    // timestamps have a limited resolution
    const alarmTimestamp = Second;
    const set = event(7, 10, alarmTimestamp, AlarmSet);
    const setReprise = reprise(7, 20, alarmTimestamp);
    const clear = event(7, 30, alarmTimestamp, AlarmClr);
    expect(notified(set)).toBe(false);
    expect(notified(setReprise)).toBe(false);
    expect(notified(clear)).toBe(false);

    expect(notified(set)).toBe(true); // another listener of the node asked for history
    expect(notified(setReprise)).toBe(true);
    expect(notified(clear)).toBe(true);
  });

  test('replay of alarm cleared more than half number range after set is rejected', () => {
    // the application's other events lie between the alarm's Set and Clear
    const set = event(7, 5, Second, AlarmSet);
    const clear = event(7, 5 + HalfNumberRange + 1000, 12 * 24 * 3600 * Second, AlarmClr);
    expect(notified(set)).toBe(false);
    expect(notified(clear)).toBe(false);

    expect(notified(set)).toBe(true); // another listener of the node asked for history
    expect(notified(clear)).toBe(true);
  });

  test('events after sender restart are accepted', () => {
    const alarmTimestamp = Second;
    expect(notified(event(7, 100, alarmTimestamp, AlarmSet))).toBe(false);
    expect(notified(reprise(7, 101, alarmTimestamp))).toBe(false);

    const timestampAfterRestart = alarmTimestamp + 60 * Second; // the sender numbers events from 1 again
    expect(notified(event(7, 1, timestampAfterRestart, AlarmSet))).toBe(false);
    expect(notified(reprise(7, 2, timestampAfterRestart))).toBe(false);
    expect(notified(reprise(7, 2, timestampAfterRestart))).toBe(true);
  });

  test('event after number wrap is accepted', () => {
    const alarmTimestamp = Second;
    expect(notified(reprise(7, LastEventNumber - 1, alarmTimestamp))).toBe(false);
    expect(notified(reprise(7, LastEventNumber, alarmTimestamp))).toBe(false);
    expect(notified(reprise(7, 1, alarmTimestamp))).toBe(false);
    expect(notified(reprise(7, LastEventNumber, alarmTimestamp))).toBe(true);
  });

  test('place of event no newer than last of its sender', () => {
    expect(place(event(7, 100, 5 * Second))).toBe(Place.New);
    checker.notified(decoded(event(7, 100, 5 * Second)));

    expect(place(event(7, 100, 5 * Second))).toBe(Place.Behind);
    expect(place(event(7, 99, 4 * Second))).toBe(Place.Behind);
    expect(place(event(7, 100 + HalfNumberRange + 1, 4 * Second))).toBe(Place.Behind);
    expect(place(event(7, 100 + HalfNumberRange, 4 * Second))).toBe(Place.FarAhead);
    expect(place(event(7, 100 + FollowingNumberRange + 1, 4 * Second))).toBe(Place.FarAhead);
    expect(place(event(7, 100 + FollowingNumberRange, 4 * Second))).toBe(Place.New);
    expect(place(event(7, 99, 6 * Second))).toBe(Place.New);
    expect(place(withSender('App.Other', event(7, 99, 4 * Second)))).toBe(Place.New);
  });

  test('event up to following number range ahead is new', () => {
    expect(notified(event(7, 1, Second))).toBe(false);
    expect(notified(event(8, 1, Second))).toBe(false);

    expect(notified(event(7, 1 + FollowingNumberRange, Second))).toBe(false);
    expect(notified(event(8, 1 + FollowingNumberRange + 1, Second))).toBe(true);
  });

  test('events after sender clock was set back are accepted', () => {
    expect(notified(event(7, 10, 3600 * Second))).toBe(false);
    expect(notified(event(7, 11, Second))).toBe(false);
    expect(notified(event(7, 10, 3600 * Second))).toBe(true);
  });

  test('events after sender restart with clock set back are rejected until clock passes newest', () => {
    expect(notified(event(7, 100, 3600 * Second))).toBe(false);
    expect(notified(event(7, 1, Second))).toBe(true); // numbered from 1 again, with an older time
    expect(notified(event(7, 2, 3601 * Second))).toBe(false);
  });

  test('events after reprises at same timestamp are accepted', () => {
    // timestamps have a millisecond resolution
    const timestamp = Second;
    expect(notified(reprise(7, 1, timestamp))).toBe(false);
    for (let number = 2; number <= 11; ++number)
      expect(notified(event(7, number, timestamp, AlarmSet))).toBe(false);
  });

  test('forwarded event with older timestamp is accepted', () => {
    // e.g. OPC UA enables a condition at its own time, then sends the alarm's time
    const enabled = withSender('App.Node.AlarmA', event(7, 1, 5 * Second));
    const set = withSender('App.Node.AlarmA', event(7, 2, 4 * Second, AlarmSet));
    expect(notified(enabled)).toBe(false);
    expect(notified(set)).toBe(false);

    expect(notified(enabled)).toBe(true); // another listener of the node asked for history
    expect(notified(set)).toBe(true);
  });

  test('newer event more than half number range after last is accepted', () => {
    // the sender's application sent many events of other senders in between
    expect(notified(event(7, 5, Second))).toBe(false);
    expect(notified(event(7, 5 + HalfNumberRange + 1000, 3600 * Second))).toBe(false);
    expect(notified(event(7, 5 + HalfNumberRange + 1001, 3600 * Second))).toBe(false);
  });
});

describe('EventDuplicateChecker with Long ids and timestamps', () => {
  const longEvent = (senderHandle, number, timestamp) => ({
    id: Long.fromBits(number, senderHandle, true), sender: 'App.Sender' + senderHandle, code: 0, status: 0, timestamp
  });

  test('event a nanosecond newer than the newest is accepted', () => {
    // nanosecond timestamps of today do not fit a number exactly
    const checker = new internal.EventDuplicateChecker();
    const newest = Long.fromString('1765000000123456789', true);
    expect(isAlreadyNotified(checker, longEvent(7, 100, newest))).toBe(false);
    expect(isAlreadyNotified(checker, longEvent(7, 1, newest))).toBe(true);
    expect(isAlreadyNotified(checker, longEvent(7, 1, newest.add(1)))).toBe(false);
  });

  test('newer timestamp whose lower half passes 2^31 is newer', () => {
    // Long keeps its lower half as a signed 32-bit number
    const checker = new internal.EventDuplicateChecker();
    const newest = Long.fromBits(0x7fffffff, 410946086, true);
    expect(isAlreadyNotified(checker, longEvent(7, 100, newest))).toBe(false);
    expect(isAlreadyNotified(checker, longEvent(7, 1, newest.add(1)))).toBe(false); // the sender restarted
  });

  test('senders with handles beyond the safe integer range are kept apart', () => {
    // ids of these senders exceed 2^53, and Long keeps the upper half of the last two negative
    const checker = new internal.EventDuplicateChecker();
    const timestamp = Long.fromNumber(Second, true);
    for (const handle of [0x7fffffff, 0x80000000, 0xffffffff])
      expect(isAlreadyNotified(checker, longEvent(handle, 5, timestamp))).toBe(false);
    for (const handle of [0x7fffffff, 0x80000000, 0xffffffff])
      expect(isAlreadyNotified(checker, longEvent(handle, 5, timestamp))).toBe(true);
    expect(notifiedSenderCount(checker)).toBe(3);
  });
});

describe('Event listeners of a node', () => {
  let node;
  let now; // local time in milliseconds

  beforeEach(() => {
    const app = new internal.AppConnection(new FakeTransport(), null, false);
    node = app.root();
    now = 0;
    node.setLocalTimeFunction(() => now);
  });

  const listener = () => jest.fn();
  const subscribe = l => node.async.subscribeToEvents(l, 0); // the request counts as confirmed when sent
  /** Adds a listener whose request for all history is sent, as the client does, but not confirmed yet. */
  const subscribeUnconfirmed = (l, startingFrom = 0) => {
    node.addEventListener(l, startingFrom);
    node.expectEventReplay();
  };
  /** Sends a request with a starting time for subscription number subscriptionNumber again, confirmed when sent. */
  const resendRequest = subscriptionNumber => {
    node.expectEventReplay();
    node.confirmEventReplay(subscriptionNumber);
  };
  const receive = (e, isSentForNode = true) => node.receiveEvent(e, isSentForNode);
  const passReplayWindow = () => { now += ReplayWindowMs; };
  const lastReceived = l => l.mock.calls[l.mock.calls.length - 1][0];

  test('history replayed for second listener is not passed to first again', () => {
    const first = listener();
    subscribe(first);
    passReplayWindow();
    receive(alarmEvent(10, 5 * Second));
    expect(first).toHaveBeenCalledTimes(1);

    const second = listener();
    subscribe(second);
    receive(alarmEvent(10, 5 * Second)); // history the server replays for the second listener

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  test('listener subscribing again is passed history again', () => {
    const l = listener();
    subscribe(l);
    receive(alarmEvent(10, 5 * Second));
    receive(alarmEvent(10, 5 * Second)); // the server's inactivity resend
    expect(l).toHaveBeenCalledTimes(1);

    subscribe(l);
    receive(alarmEvent(10, 5 * Second)); // history the listener asked for again

    expect(l).toHaveBeenCalledTimes(2);
  });

  test('alarm cleared long after set stays cleared for first listener when second subscribes', () => {
    const set = alarmEvent(5, Second);
    // the application reported more than half its event number range in between
    const clear = alarmEvent(5 + HalfNumberRange + 1000, Second + 12 * 24 * 3600 * Second);
    const first = listener();
    subscribe(first);
    passReplayWindow();
    receive(set);
    receive(clear);
    expect(first).toHaveBeenCalledTimes(2);

    const second = listener();
    subscribe(second);
    receive(set); // history the server replays for the second listener
    receive(clear);

    expect(first).toHaveBeenCalledTimes(2);
    expect(lastReceived(first).id).toBe(clear.id);
    expect(second).toHaveBeenCalledTimes(2);
  });

  test('every event outside replay window is passed to every listener', () => {
    const l = listener();
    const later = listener();
    subscribeUnconfirmed(later, 10 * Second);
    subscribe(l);
    receive(alarmEvent(10, 5 * Second));
    passReplayWindow();

    receive(alarmEvent(11, 4 * Second)); // e.g. the Set open62541 sends after Enabled
    receive(alarmEvent(11 + HalfNumberRange + 1000, 4 * Second)); // its sender was quiet for half the number range
    expect(l).toHaveBeenCalledTimes(3);
    expect(later).toHaveBeenCalledTimes(2);
  });

  test('server resend outside replay window is not passed on again', () => {
    const l = listener();
    subscribe(l);
    passReplayWindow();
    receive(alarmEvent(10, 5 * Second));
    receive(alarmEvent(11, 6 * Second));
    receive(alarmEvent(11, 6 * Second));
    expect(l).toHaveBeenCalledTimes(2);
  });

  test('replayed event resent after replay window is not passed on again', () => {
    // the server repeats the last event it sent to the node, here the end of the replay
    const first = listener();
    subscribe(first);
    passReplayWindow();
    const set = alarmEvent(1000, Second);
    receive(set);
    receive(alarmEvent(1100, Second)); // reprise
    receive(alarmEvent(1200, Second)); // Clear on source disconnect, not pooled
    expect(first).toHaveBeenCalledTimes(3);

    const second = listener();
    subscribe(second);
    receive(set);
    passReplayWindow();
    receive(set);

    expect(first).toHaveBeenCalledTimes(3);
    expect(second).toHaveBeenCalledTimes(1);
  });

  test('resent last event of replay across wrap is not passed on again', () => {
    // the server replays its history sorted by event id, so the event before the wrap comes last
    const first = listener();
    subscribe(first);
    passReplayWindow();
    const lastBeforeWrap = alarmEvent(LastEventNumber, Second);
    receive(lastBeforeWrap);
    for (let number = 1; number <= 40; ++number)
      receive(alarmEvent(number, Second + number));

    const second = listener();
    subscribe(second);
    for (let number = 1; number <= 40; ++number)
      receive(alarmEvent(number, Second + number));
    receive(lastBeforeWrap); // older history, which the second listener does not get
    passReplayWindow();
    receive(lastBeforeWrap);

    expect(first).toHaveBeenCalledTimes(41);
    expect(second).toHaveBeenCalledTimes(40);
  });

  test('earlier event repeated outside replay window is passed on', () => {
    // the server repeats only the last event it sent
    const l = listener();
    subscribe(l);
    passReplayWindow();
    receive(alarmEvent(10, 5 * Second));
    receive(alarmEvent(11, 6 * Second));
    receive(alarmEvent(10, 5 * Second));
    expect(l).toHaveBeenCalledTimes(3);
  });

  test('replay of set before clear with same timestamp is not passed to existing listener', () => {
    const first = listener();
    subscribe(first);
    passReplayWindow();
    const set = alarmEvent(5, Second);
    const clear = alarmEvent(5 + HalfNumberRange + 1000, Second);
    receive(set);
    for (let number = 5 + 1000; number < 5 + HalfNumberRange; number += Math.floor(LastEventNumber / 16))
      receive(alarmEvent(number, Second)); // reprises
    receive(clear);
    const passedOnCount = first.mock.calls.length;

    const second = listener();
    subscribe(second);
    receive(set);
    receive(clear);

    expect(first).toHaveBeenCalledTimes(passedOnCount);
    expect(lastReceived(first).id).toBe(clear.id);
  });

  test('history replayed again is not passed on again to listener that asked for it', () => {
    const first = listener();
    subscribe(first);
    passReplayWindow();
    receive(alarmEvent(10, 5 * Second));
    receive(alarmEvent(11, 6 * Second));

    const second = listener();
    subscribe(second);
    receive(alarmEvent(10, 5 * Second));
    receive(alarmEvent(11, 6 * Second));
    const third = listener();
    subscribe(third);
    receive(alarmEvent(10, 5 * Second));
    receive(alarmEvent(11, 6 * Second));

    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(2);
    expect(third).toHaveBeenCalledTimes(2);
  });

  test('events missed before a resubscribe are passed on from replay', () => {
    const l = listener();
    subscribe(l);
    passReplayWindow();
    receive(alarmEvent(10, 5 * Second));

    resendRequest(0); // the client subscribed again for no listener of its own
    receive(alarmEvent(10, 5 * Second));
    receive(alarmEvent(11, 4 * Second));
    receive(alarmEvent(12, 6 * Second));

    expect(l).toHaveBeenCalledTimes(3);
    expect(lastReceived(l).id).toBe(alarmEvent(12, 6 * Second).id);
  });

  test('replayed event from behind keeps replay window open', () => {
    const first = listener();
    subscribe(first);
    passReplayWindow();
    receive(alarmEvent(100, 20 * Second));
    const second = listener();
    subscribe(second);
    const replayStart = now;
    const farAheadWithOlderTimestamp = alarmEvent(100 + 2 ** 21, 20 * Second);

    now = replayStart + ReplayWindowMs - 1;
    receive(alarmEvent(50, 10 * Second));
    now = replayStart + ReplayWindowMs + 1;
    receive(farAheadWithOlderTimestamp);
    expect(first).toHaveBeenCalledTimes(1);

    now += ReplayWindowAfterReplayedEventMs;
    receive(alarmEvent(101 + 2 ** 21, 20 * Second));
    expect(first).toHaveBeenCalledTimes(2);
  });

  test('live reprises do not keep replay window open', () => {
    const first = listener();
    subscribe(first);
    passReplayWindow();
    receive(alarmEvent(10, Second)); // Set
    receive(alarmEvent(1000, Second)); // reprise
    const second = listener();
    subscribe(second);
    const replayStart = now;
    receive(alarmEvent(10, Second)); // replayed Set; reprises are not pooled
    for (let repriseCount = 1; repriseCount <= 5; ++repriseCount) {
      now += 4 * SecondMs;
      receive(alarmEvent(1000 + repriseCount * 1000, Second));
    }
    expect(now).toBeGreaterThan(replayStart + ReplayWindowMs);

    receive(alarmEvent(6000 + 2 ** 21, Second)); // e.g. a Clear on source disconnect keeping the alarm's time
    expect(first).toHaveBeenCalledTimes(8);
    expect(second).toHaveBeenCalledTimes(7);
  });

  test('listener gets history until its subscription is confirmed', () => {
    const first = listener();
    subscribe(first);
    passReplayWindow();
    receive(alarmEvent(10, 5 * Second, 'App.Node.AlarmA'));
    receive(alarmEvent(11, 6 * Second, 'App.Node.AlarmB'));

    const second = listener();
    subscribeUnconfirmed(second); // a request not confirmed yet
    const secondSubscription = node.lastEventSubscriptionNumber();
    passReplayWindow();
    receive(alarmEvent(12, 7 * Second, 'App.Node.AlarmA'));
    resendRequest(secondSubscription); // the request is resent
    receive(alarmEvent(10, 5 * Second, 'App.Node.AlarmA'));
    receive(alarmEvent(11, 6 * Second, 'App.Node.AlarmB'));
    receive(alarmEvent(12, 7 * Second, 'App.Node.AlarmA'));

    expect(first).toHaveBeenCalledTimes(3);
    expect(second).toHaveBeenCalledTimes(2);
    expect(lastReceived(second).id).toBe(alarmEvent(11, 6 * Second, 'App.Node.AlarmB').id);
  });

  test('unconfirmed listener gets live events in later replay window', () => {
    const first = listener();
    subscribe(first);
    passReplayWindow();
    receive(alarmEvent(10, 5 * Second));

    const second = listener();
    subscribeUnconfirmed(second); // its request is never confirmed
    receive(alarmEvent(10, 5 * Second));
    passReplayWindow();
    receive(alarmEvent(20, 5 * Second)); // e.g. a reprise
    const third = listener();
    subscribe(third);
    receive(alarmEvent(10, 5 * Second));

    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(2);
    passReplayWindow();
    receive(alarmEvent(21 + 2 ** 21, 5 * Second));
    expect(first).toHaveBeenCalledTimes(3);
    expect(second).toHaveBeenCalledTimes(3);
  });

  test('confirmation of later listener does not end history of earlier listener', () => {
    const first = listener();
    subscribe(first);
    passReplayWindow();
    receive(alarmEvent(10, 5 * Second, 'App.Node.AlarmA'));
    receive(alarmEvent(11, 6 * Second, 'App.Node.AlarmB'));

    const second = listener();
    subscribeUnconfirmed(second); // a request not confirmed yet
    const secondSubscription = node.lastEventSubscriptionNumber();
    const third = listener();
    subscribe(third);
    passReplayWindow();
    receive(alarmEvent(12, 7 * Second, 'App.Node.AlarmA'));
    resendRequest(secondSubscription); // the request is resent
    receive(alarmEvent(10, 5 * Second, 'App.Node.AlarmA'));
    receive(alarmEvent(11, 6 * Second, 'App.Node.AlarmB'));
    receive(alarmEvent(12, 7 * Second, 'App.Node.AlarmA'));

    expect(second).toHaveBeenCalledTimes(2);
    expect(lastReceived(second).id).toBe(alarmEvent(11, 6 * Second, 'App.Node.AlarmB').id);
  });

  test('resend of last event sent for node is not passed on after events sent for other node', () => {
    // the server adds the node to an event it sends for a subscribed parent and keeps its last sent
    const l = listener();
    subscribe(l);
    passReplayWindow();
    const set = alarmEvent(10, Second);
    const clear = alarmEvent(20, 30 * Second);
    receive(set);
    receive(clear, false);
    receive(set);

    expect(l).toHaveBeenCalledTimes(2);
    expect(lastReceived(l).id).toBe(clear.id);
  });

  test('resend merged into event for other node is not passed on', () => {
    // the server adds the node to an event already queued for a subscribed parent
    const l = listener();
    subscribe(l);
    passReplayWindow();
    const set = alarmEvent(10, Second);
    receive(set);
    receive(set, false);

    expect(l).toHaveBeenCalledTimes(1);
  });

  test('clear with id and timestamp of last event sent for node is passed on', () => {
    // a subscribed parent is listed first, so the server keeps the Set as last sent for the node
    const l = listener();
    subscribe(l);
    passReplayWindow();
    const set = { ...alarmEvent(1, Second), code: AlarmSet, status: ErrorSet | ErrorUnacked };
    receive(set);
    // the last number before the counter wraps
    const setReprise = { ...set, id: alarmEvent(LastEventNumber, Second).id, code: set.code | AlarmReprise };
    receive(setReprise, false);
    const clear = { ...set, code: AlarmClr | AlarmAck | AlarmReprise, status: 0 }; // on a source disconnect
    receive(clear, false);

    expect(l).toHaveBeenCalledTimes(3);
    expect(lastReceived(l).status).toBe(0);
  });

  test('set like last event sent for node but with new data is passed on after wrap', () => {
    // a subscribed parent is listed first, so the server keeps the Set as last sent for the node
    const l = listener();
    subscribe(l);
    passReplayWindow();
    const set = {
      ...alarmEvent(1, Second), code: AlarmSet, status: ErrorSet | ErrorUnacked, data: [{ name: 'EventId', value: '1' }]
    };
    receive(set);
    const clear = { ...set, id: alarmEvent(LastEventNumber, Second).id, code: AlarmClr, status: 0 };
    receive(clear, false);
    receive(set, false); // the server's resend of its last event sent for the node, older than the Clear
    const setAfterWrap = { ...set, data: [{ name: 'EventId', value: '2' }] }; // active again, keeping its time
    receive(setAfterWrap, false);

    expect(l).toHaveBeenCalledTimes(3);
    expect(lastReceived(l).data).toEqual(setAfterWrap.data);
  });

  test('listener without history gets live event older than its subscription', () => {
    // the target's clock runs behind the client's
    now = 100 * SecondMs;
    const l = listener();
    node.async.subscribeToEvents(l);
    receive(alarmEvent(10, 90 * Second));

    expect(l).toHaveBeenCalledTimes(1);
  });

  test('resends in replay window do not keep it open', () => {
    // the server resends every 4 s, as at a short inactivity resend interval
    const first = listener();
    subscribe(first);
    passReplayWindow();
    const set = alarmEvent(10, Second);
    receive(set);
    const second = listener();
    subscribe(second);
    receive(set); // replayed
    for (let resend = 0; resend < 10; ++resend) {
      now += 4 * SecondMs;
      receive(set);
    }

    receive(alarmEvent(10 + 2 ** 21, Second)); // e.g. a Clear on source disconnect keeping the alarm's time
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(2);
  });

  test('resend in replay window after events sent for other node does not keep it open', () => {
    const first = listener();
    subscribe(first);
    passReplayWindow();
    const set = alarmEvent(10, Second);
    receive(set);
    receive(alarmEvent(20, 30 * Second), false); // sent for a subscribed parent
    const second = listener();
    subscribe(second);
    now += ReplayWindowMs - SecondMs;
    receive(set); // resent near the end of the window

    now += 2 * SecondMs;
    receive(alarmEvent(20 + 2 ** 21, 30 * Second)); // e.g. a Clear on source disconnect keeping the alarm's time
    expect(first).toHaveBeenCalledTimes(3);
  });

  test('resend in replay window does not undo later event for existing listener', () => {
    const first = listener(); // a subscribed parent is listed first, so the server keeps the Set as last sent
    subscribe(first);
    passReplayWindow();
    const set = alarmEvent(10, Second);
    receive(set);
    const clear = alarmEvent(0x0fffffff - 20, 30 * Second); // numbered just before the counter wraps
    receive(clear, false);
    const second = listener();
    subscribe(second);
    receive(set); // the server's resend, sent before the history
    receive(clear); // replayed

    expect(first).toHaveBeenCalledTimes(2);
    expect(lastReceived(first).id).toBe(clear.id);
    expect(second).toHaveBeenCalledTimes(2);
    expect(lastReceived(second).id).toBe(clear.id);
  });

  test('listener removing itself does not keep the event from the next listener', () => {
    const first = jest.fn(e => { if (e.status === 0) node.async.unsubscribeFromEvents(first); });
    const second = listener();
    subscribe(first);
    subscribe(second);
    passReplayWindow();
    receive({ ...alarmEvent(10, 10 * Second), status: 1 });
    receive({ ...alarmEvent(11, 20 * Second), status: 0 });

    expect(second).toHaveBeenCalledTimes(2);
    expect(lastReceived(second).status).toBe(0);
  });

  test('listener removed by an earlier listener does not get the event being passed on', () => {
    const second = listener();
    const first = jest.fn(() => { node.async.unsubscribeFromEvents(second); });
    subscribe(first);
    subscribe(second);
    passReplayWindow();
    receive(alarmEvent(10, 10 * Second));

    expect(second).not.toHaveBeenCalled();
  });

  test('listener subscribed again by an earlier listener gets the event being passed on', () => {
    const second = listener();
    const first = jest.fn(e => { if (e.status === 0) node.async.subscribeToEvents(second); });
    subscribe(first);
    subscribe(second);
    passReplayWindow();
    receive({ ...alarmEvent(10, 10 * Second), status: 1 });
    receive({ ...alarmEvent(11, 20 * Second), status: 0 });

    expect(second).toHaveBeenCalledTimes(2);
    expect(lastReceived(second).status).toBe(0);
  });

  test('listener added by a listener does not get the event being passed on', () => {
    const second = listener();
    const first = jest.fn(() => { node.addEventListener(second, 0); });
    subscribe(first);
    passReplayWindow();
    receive(alarmEvent(10, 10 * Second));

    expect(second).not.toHaveBeenCalled();
  });

  test('live reprised Clear before history is not undone by older Set', () => {
    // such as the Clear an older OPC UA IO sends on disconnect; the server does not keep it, so no history repeats it
    const first = listener();
    subscribe(first);
    passReplayWindow();
    const set = { ...alarmEvent(10, Second), code: AlarmSet, status: 1 };
    receive(set);
    const second = listener();
    subscribe(second);
    receive({ ...alarmEvent(20, Second), code: AlarmClr | AlarmAck | AlarmReprise }); // live, before the request
    receive(set); // history

    expect(second).toHaveBeenCalledTimes(1);
    expect(lastReceived(second).status).toBe(0);
    expect(lastReceived(first).status).toBe(0);
  });

  test('live reprised Clear before late history is not undone by older Set', () => {
    const first = listener();
    subscribe(first);
    passReplayWindow();
    const set = { ...alarmEvent(10, Second), code: AlarmSet, status: 1 };
    receive(set);
    const second = listener();
    subscribeUnconfirmed(second); // its request times out before the server handles it
    passReplayWindow();
    receive({ ...alarmEvent(20, Second), code: AlarmClr | AlarmAck | AlarmReprise });
    resendRequest(node.lastEventSubscriptionNumber()); // the request sent again
    receive(set); // history

    expect(second).toHaveBeenCalledTimes(1);
    expect(lastReceived(second).status).toBe(0);
  });

  test('live event before history keeps latest event of its sender', () => {
    // the older history of that sender is not passed on, as it would undo the latest event
    const first = listener();
    subscribe(first);
    passReplayWindow();
    const set = alarmEvent(10, Second);
    receive(set);
    const second = listener();
    subscribe(second);
    const clear = alarmEvent(20, 2 * Second);
    receive(clear); // live, sent before the server handled the request
    receive(set); // history
    receive(clear); // history

    expect(second).toHaveBeenCalledTimes(1);
    expect(lastReceived(second).id).toBe(clear.id);
  });

  test('history of confirmed listener ends at first event after its replay window', () => {
    const first = listener();
    node.async.subscribeToEvents(first, 10 * Second);
    passReplayWindow();
    receive(alarmEvent(10, 20 * Second));

    const second = listener();
    subscribe(second);
    receive(alarmEvent(11, 5 * Second)); // a live Set with the older source time of its condition

    expect(first).toHaveBeenCalledTimes(2);
  });

  test('history of confirmed listener on quiet node ends when next replay window opens', () => {
    const first = listener();
    node.async.subscribeToEvents(first, 10 * Second);
    passReplayWindow();

    const second = listener();
    subscribe(second);
    receive(alarmEvent(11, 5 * Second)); // a live Set with the older source time of its condition

    expect(first).toHaveBeenCalledTimes(1);
  });

  test('listener changing the event it got does not let the resend through', () => {
    const l = jest.fn(e => { e.data[0].value = 'changed'; });
    subscribe(l);
    passReplayWindow();
    const set = () => ({ ...alarmEvent(10, Second), data: [{ name: 'EventId', value: '1' }] });
    receive(set());
    receive(set()); // the server's inactivity resend

    expect(l).toHaveBeenCalledTimes(1);
  });

  test('confirmed listener on quiet node gets older live events in next replay window', () => {
    now = 1000 * SecondMs;
    const first = listener();
    node.async.subscribeToEvents(first, now * 1e6); // the server has no history from that time
    passReplayWindow();
    now += 600 * SecondMs;

    const second = listener();
    subscribe(second);
    receive(alarmEvent(11, now * 1e6)); // Enabled, sent by open62541 with the current time
    receive(alarmEvent(12, 900 * Second)); // the Set, with the older source time of the condition

    expect(first).toHaveBeenCalledTimes(2);
    expect(lastReceived(first).id).toBe(alarmEvent(12, 900 * Second).id);
  });

  test('subscribe in confirmed listener\'s replay window keeps its history', () => {
    const first = listener();
    subscribe(first);
    passReplayWindow();
    receive(alarmEvent(10, 5 * Second));

    const second = listener();
    subscribe(second);
    now += 2 * SecondMs;
    const third = listener();
    subscribe(third);
    receive(alarmEvent(10, 5 * Second)); // history the server replays for the second listener

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(third).toHaveBeenCalledTimes(1);
  });

  test('confirmed listener subscribing again gets history again', () => {
    const l = listener();
    subscribe(l);
    passReplayWindow();
    receive(alarmEvent(10, 5 * Second));

    subscribe(l);
    receive(alarmEvent(10, 5 * Second)); // history the listener asked for again

    expect(l).toHaveBeenCalledTimes(2);
  });

  test('history after subscribe without request ids is not passed to existing listener', () => {
    const existing = listener();
    subscribe(existing);
    passReplayWindow();
    receive(alarmEvent(10, 10 * Second));

    const added = listener();
    subscribe(added);
    receive(alarmEvent(5, 5 * Second));
    receive(alarmEvent(10, 10 * Second));

    expect(existing).toHaveBeenCalledTimes(1);
    expect(added).toHaveBeenCalledTimes(2);
  });

  test('resend queued before subscribe is not passed to existing listener', () => {
    const existing = listener();
    subscribe(existing);
    passReplayWindow();
    const set = alarmEvent(10, 10 * Second);
    receive(set);

    const added = listener();
    subscribe(added);
    receive(set); // the resend queued before the request
    receive(set); // history

    expect(existing).toHaveBeenCalledTimes(1);
    expect(added).toHaveBeenCalledTimes(1);
  });

  test('empty event confirming a request is not passed on', () => {
    const l = listener();
    subscribe(l);
    receive({ id: 0, sender: '', code: 0, status: 0, timestamp: 0, data: [] });
    passReplayWindow();
    receive({ id: 0, sender: '', code: 0, status: 0, timestamp: 0, data: [] });

    expect(l).not.toHaveBeenCalled();
  });

  test('history of first listener repeated live is passed on once', () => {
    // an event that comes while the server collects the history can be sent both in the history and live
    const l = listener();
    subscribe(l);
    receive(alarmEvent(9, 4 * Second));
    receive(alarmEvent(10, 5 * Second));
    receive(alarmEvent(9, 4 * Second));
    receive(alarmEvent(10, 5 * Second));

    expect(l).toHaveBeenCalledTimes(2);
  });

  test('listener without history opens no replay window', () => {
    const first = listener();
    subscribe(first);
    receive(alarmEvent(10, 5 * Second));
    passReplayWindow();

    const second = listener();
    node.async.subscribeToEvents(second); // live events only, so the server sends no history
    receive(alarmEvent(9, 4 * Second));

    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(1);
  });

  test('listener added with history opens no replay window until its request is sent', () => {
    const first = listener();
    subscribe(first);
    passReplayWindow();
    receive(alarmEvent(9, 4 * Second));
    receive(alarmEvent(10, 5 * Second));

    node.addEventListener(listener(), 0);
    receive(alarmEvent(9, 4 * Second)); // e.g. the Set open62541 sends after Enabled

    expect(first).toHaveBeenCalledTimes(3);
  });

  test('history for second listener is not passed to listener without history', () => {
    const first = listener();
    node.async.subscribeToEvents(first); // live events only
    receive(alarmEvent(9, 4 * Second));
    receive(alarmEvent(10, 5 * Second));

    const second = listener();
    subscribe(second);
    receive(alarmEvent(9, 4 * Second)); // history the server replays for the second listener
    receive(alarmEvent(10, 5 * Second));

    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(2);
  });

  test('history of listeners subscribed before any event is passed on once', () => {
    const first = listener();
    subscribe(first);
    const second = listener();
    subscribe(second);
    for (let replay = 0; replay < 2; ++replay) { // the history the server sends for each request
      receive(alarmEvent(9, 4 * Second));
      receive(alarmEvent(10, 5 * Second));
    }

    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(2);
  });

  test('reprises of standing alarm are passed on after newer events of other senders', () => {
    const l = listener();
    subscribe(l);
    receive(event(7, 1, Second, AlarmSet));
    let number = 2;
    for (let repriseCount = 1; repriseCount <= 10; ++repriseCount) {
      now += 40 * SecondMs;
      receive(event(8, number++, (1 + 40 * repriseCount) * Second));
      receive(reprise(7, number++, Second));
    }
    expect(l).toHaveBeenCalledTimes(21);
  });
});

describe('Events received from the server', () => {
  let originalWebSocket;
  let app;
  let ws;
  let sockets;
  let received;

  beforeEach(async () => {
    jest.useFakeTimers();
    originalWebSocket = global.WebSocket;
    const { MockWebSocket, instances } = createMockWebSocketFactory();
    global.WebSocket = MockWebSocket;

    app = new internal.AppConnection('ws://127.0.0.1:7689', null, true);
    sockets = instances;
    ws = instances[0];
    await jest.advanceTimersByTimeAsync(10);
    ws.simulateMessage(createHelloMessage({ compatVersion: 4 }));
    await jest.advanceTimersByTimeAsync(10);
    ws.simulateMessage(createSystemStructureResponse('TestSystem'));
    await jest.advanceTimersByTimeAsync(10);

    received = [];
    app.root().async.subscribeToEvents(e => received.push(e), 0);
  });

  afterEach(() => {
    app.close();
    global.WebSocket = originalWebSocket;
    jest.useRealTimers();
  });

  async function receive(events) {
    ws.simulateMessage(createEventResponse(0, events));
    await jest.advanceTimersByTimeAsync(10);
  }

  async function passReplayWindow() {
    await jest.advanceTimersByTimeAsync(ReplayWindowMs);
  }

  async function reconnect() {
    ws.closed = true; // the connection drops
    ws.readyState = 3;
    ws.onclose({ code: 1006, reason: 'Connection lost' });
    await jest.advanceTimersByTimeAsync(3000);
    expect(sockets.length).toBe(2);
    ws = sockets[1];
    await jest.advanceTimersByTimeAsync(10);
    ws.simulateMessage(createHelloMessage({ compatVersion: 4 }));
    await jest.advanceTimersByTimeAsync(10);
    ws.simulateMessage(createSystemStructureResponse('TestSystem'));
    await jest.advanceTimersByTimeAsync(10);
  }

  // events passed on, as sender handle and event number
  const passedOn = () => received.map(e => {
    const id = Long.fromValue(e.id);
    return [id.high, id.low & LastEventNumber];
  });

  test('events across wrap are passed to the node in server order', async () => {
    const receiveEvent = jest.spyOn(app.root(), 'receiveEvent');
    // the server sends its history sorted by event id
    await receive([event(7, 5, 2000), event(7, LastEventNumber - 15, 1000)]);

    expect(receiveEvent.mock.calls.map(([e, isSentForNode]) => [Long.fromValue(e.id).low, isSentForNode]))
      .toEqual([[5, true], [LastEventNumber - 15, true]]);
  });

  test('event for several nodes is sent for the first node only', async () => {
    const receiveEvent = jest.spyOn(app.root(), 'receiveEvent');
    const parentNodeId = 99; // e.g. a subscribed parent of the node, not known to this client
    await receive([{ ...event(7, 10, 1000), nodeId: [0, parentNodeId] }]);
    await receive([{ ...event(7, 11, 2000), nodeId: [parentNodeId, 0] }]);

    expect(receiveEvent.mock.calls.map(call => call[1])).toEqual([true, false]);
  });

  test('live events with old timestamps and far apart numbers are all passed on', async () => {
    await passReplayWindow();
    await receive([event(7, 10, 5 * Second)]);
    await receive([event(7, 11, 4 * Second)]); // e.g. the Set open62541 sends after Enabled
    await receive([event(7, 11 + HalfNumberRange + 1000, 4 * Second)]); // quiet for half the number range
    expect(passedOn()).toEqual([[7, 10], [7, 11], [7, 11 + HalfNumberRange + 1000]]);
  });

  test('resend after an event sent for another node is not passed on', async () => {
    await passReplayWindow();
    const set = event(7, 10, Second, AlarmSet);
    await receive([set]);
    await receive([{ ...event(7, 20, 30 * Second, AlarmClr), nodeId: [99, 0] }]); // sent for a subscribed parent
    await receive([set]); // the server's inactivity resend
    expect(passedOn()).toEqual([[7, 10], [7, 20]]);
  });

  test('reprises across counter wrap are passed on once', async () => {
    const alarmTimestamp = Second;
    await passReplayWindow();
    await receive([event(7, LastEventNumber - 1, alarmTimestamp, AlarmSet)]);
    await receive([reprise(7, LastEventNumber, alarmTimestamp)]);
    await receive([reprise(7, 1, alarmTimestamp)]);
    await receive([reprise(7, 1, alarmTimestamp)]); // the server's inactivity resend
    expect(passedOn()).toEqual([[7, LastEventNumber - 1], [7, LastEventNumber], [7, 1]]);
  });

  test('history replayed for another listener is passed on once', async () => {
    const alarmTimestamp = Second;
    const history = [
      event(7, 10, alarmTimestamp, AlarmSet),
      reprise(7, 20, alarmTimestamp),
      clearOnSourceDisconnect(7, 30, alarmTimestamp),
      event(7, 40, alarmTimestamp, AlarmSet)
    ];
    await receive(history);
    await passReplayWindow();
    const other = [];
    app.root().async.subscribeToEvents(e => other.push(e), 0);
    await receive(history); // the history the other listener asked for
    expect(passedOn()).toEqual([[7, 10], [7, 20], [7, 30], [7, 40]]);
    expect(other.length).toBe(4);
  });

  test('ack handler of an event is passed on', async () => {
    await receive([{ ...event(7, 10, Second, AlarmSet), ackHandlerNodeName: 'Ack', ackHandlerParamDataNames: ['Id'] }]);
    expect(received[0].ackHandlerNodeName).toBe('Ack');
    expect(received[0].ackHandlerParamDataNames).toEqual(['Id']);
  });

  test('events replayed after reconnect are passed on once', async () => {
    const alarmTimestamp = Second;
    await receive([event(7, 10, alarmTimestamp, AlarmSet), reprise(7, 20, alarmTimestamp)]);
    await reconnect();

    // the server replays from the resume point, which is inclusive
    await receive([event(7, 10, alarmTimestamp, AlarmSet), reprise(7, 20, alarmTimestamp), reprise(7, 30, alarmTimestamp)]);
    expect(passedOn()).toEqual([[7, 10], [7, 20], [7, 30]]);
  });

  test('history of first request repeated live is passed on once', async () => {
    // an event that comes while the server collects the history can be sent both in the history and live
    await receive([event(7, 9, 9 * Second), event(7, 10, 10 * Second)]);
    await receive([event(7, 9, 9 * Second)]);
    await receive([event(7, 10, 10 * Second)]);
    expect(passedOn()).toEqual([[7, 9], [7, 10]]);
  });

  test('request without history opens no replay window', async () => {
    await receive([event(7, 10, 10 * Second)]);
    await passReplayWindow();
    const other = [];
    app.root().async.subscribeToEvents(e => other.push(e)); // live events only, so the server sends no history
    await receive([event(7, 9, 9 * Second)]);
    expect(passedOn()).toEqual([[7, 10], [7, 9]]);
    expect(other.length).toBe(1);
  });

  test('listener without history asks for no history after reconnect before any event', async () => {
    app.root().async.subscribeToEvents(() => {}); // live events only
    await reconnect();
    // the requests sent again on the new connection, for the listener with history and the one without
    const eventRequests = ws.getAllSentContainers().filter(c => c.eventRequest.length > 0).map(c => c.eventRequest[0]);
    expect(eventRequests.map(r => r.hasOwnProperty('startingFrom'))).toEqual([true, false]);
  });

  test('events replayed after reconnect outside the first replay window are passed on once', async () => {
    const alarmTimestamp = Second;
    await passReplayWindow();
    await receive([event(7, 10, alarmTimestamp, AlarmSet), reprise(7, 20, alarmTimestamp)]);
    await reconnect();

    await receive([event(7, 10, alarmTimestamp, AlarmSet), reprise(7, 20, alarmTimestamp), reprise(7, 30, alarmTimestamp)]);
    expect(passedOn()).toEqual([[7, 10], [7, 20], [7, 30]]);
  });
});
