/**
 * A user can take any time to log in, also when a page connects again.
 */

global.WebSocket = require('ws');
const studio = require('../index');
const {
  ContainerType,
  CDPNodeType,
  CDPValueType,
  ServiceMessageKind,
  AuthResultCode,
  createHelloMessage,
  createSystemStructureResponse,
  createSingleGetterResponse,
  createAuthResponse,
  createServicesNotification,
  createStudioApiServiceInfo,
  createServiceMessage,
  createMockWebSocketFactory,
  protocol
} = require('./fakeData');

const APP_ID = 100;
const SIGNAL_ID = 200;
const LIMIT_ID = 201;
const realSetImmediate = setImmediate; // not faked
const SLOW_MS = 10 * 60 * 1000;

describe('Slow login', () => {
  const originalWebSocket = global.WebSocket;
  let sockets;
  let logIn; // answers the latest request for credentials
  let listener;
  let client;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    const { MockWebSocket, instances } = createMockWebSocketFactory();
    global.WebSocket = MockWebSocket;
    sockets = instances;
    listener = {
      credentialsRequested: jest.fn(() => new Promise((resolve, reject) => {
        logIn = () => resolve({ Username: 'user', Password: 'pass' });
        logIn.cancel = () => reject(new Error('cancelled'));
      }))
    };
    client = new studio.api.Client('ws://127.0.0.1:7689', listener, true);
  });

  afterEach(() => {
    client.close();
    global.WebSocket = originalWebSocket;
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  const pass = (ms = 10) => jest.advanceTimersByTimeAsync(ms);

  async function receive(socket, message) {
    socket.simulateMessage(message);
    await pass();
  }

  const askForLogin = socket => receive(socket, createHelloMessage({ challenge: new Uint8Array(16) }));

  async function acceptLogin(socket) {
    socket.clearSent();
    logIn();
    while (!socket.sent.length) // the password is hashed outside of the fake timers
      await new Promise(resolve => realSetImmediate(resolve));
    expect(protocol.AuthRequest.decode(socket.sent[0]).userId).toBe('user');
    socket.clearSent();
    await receive(socket, createAuthResponse(AuthResultCode.eGranted));
  }

  const requestsOf = (socket, type) => socket.getAllSentContainers().filter(c => c.messageType === type);

  async function answerStructureRequests(socket, ids = { signal: SIGNAL_ID, limit: LIMIT_ID }) {
    const app = { name: 'App', nodeId: APP_ID, isLocal: true, nodeType: CDPNodeType.CDP_APPLICATION };
    const property = (name, nodeId) => ({ name, nodeId, nodeType: CDPNodeType.CDP_PROPERTY,
      valueType: CDPValueType.eDOUBLE });
    const signal = property('Signal', ids.signal);
    const limit = property('Limit', ids.limit);
    const structureOf = (info, children) => protocol.Container.encode(protocol.Container.create({
      messageType: ContainerType.eStructureResponse,
      structureResponse: [{ info, node: children.map(child => ({ info: child })) }]
    })).finish();
    const answers = {
      0: createSystemStructureResponse('System', [app]),
      [APP_ID]: structureOf(app, [signal, limit]),
      [ids.signal]: structureOf(signal, []),
      [ids.limit]: structureOf(limit, [])
    };
    for (let i = 0; i < requestsOf(socket, ContainerType.eStructureRequest).length; i++) {
      const [id = 0] = requestsOf(socket, ContainerType.eStructureRequest)[i].structureRequest;
      await receive(socket, answers[id]);
    }
  }

  async function connectAndSubscribe() {
    const values = [];
    let signal;
    client.find('App.Signal').then(node => {
      signal = node;
      node.subscribeToValues(value => values.push(value));
    }).catch(() => {});
    await pass();
    await askForLogin(sockets[0]);
    await acceptLogin(sockets[0]);
    await answerStructureRequests(sockets[0]);
    await receive(sockets[0], createSingleGetterResponse(SIGNAL_ID, 1));
    expect(values).toEqual([1]);
    return { values, signal };
  }

  async function loseConnection() {
    const count = sockets.length;
    sockets[count - 1].onclose({ code: 1006 });
    await pass(3000);
    expect(sockets.length).toBe(count + 1);
    return sockets[count];
  }

  async function expectValues(socket, values) {
    expect(requestsOf(socket, ContainerType.eGetterRequest).length).toBeGreaterThan(0);
    await receive(socket, createSingleGetterResponse(SIGNAL_ID, 2));
    expect(values[values.length - 1]).toBe(2);
  }

  test('of a page that connects first is waited for', async () => {
    const connected = jest.fn();
    const failed = jest.fn();
    client.root().then(connected, failed);
    await pass();
    await askForLogin(sockets[0]);
    await pass(SLOW_MS);
    await acceptLogin(sockets[0]);
    await answerStructureRequests(sockets[0]);
    expect(failed).not.toHaveBeenCalled();
    expect(connected).toHaveBeenCalled();
    expect(sockets.length).toBe(1);
  });

  test('of a page that connects again brings the values back', async () => {
    const { values } = await connectAndSubscribe();
    const socket = await loseConnection();
    await askForLogin(socket);
    await pass(SLOW_MS);
    expect(sockets.length).toBe(2);
    await acceptLogin(socket);
    await answerStructureRequests(socket);
    await expectValues(socket, values);
  });

  test('gets no other message before it', async () => {
    const { signal } = await connectAndSubscribe();
    const socket = await loseConnection();
    await askForLogin(socket);
    expect(signal.setValue(5)).toBe(false); // another user may be the one who logs in
    signal.subscribeToValues(() => {});
    await pass(SLOW_MS);
    expect(socket.sent).toEqual([]);
    expect(listener.credentialsRequested).toHaveBeenCalledTimes(2);

    await acceptLogin(socket);
    await answerStructureRequests(socket);
    expect(requestsOf(socket, ContainerType.eGetterRequest).length).toBeGreaterThan(0);
    expect(requestsOf(socket, ContainerType.eSetterRequest)).toEqual([]);
  });

  test.each([['is', true], ['is not', false]])('that %s needed drops a value set meanwhile', async (_, isNeeded) => {
    const { signal } = await connectAndSubscribe();
    sockets[0].readyState = 3; // CLOSED
    expect(signal.setValue(4)).toBe(false);
    const socket = await loseConnection();
    expect(signal.setValue(5)).toBe(false);
    expect(socket.sent).toEqual([]);
    if (isNeeded) {
      await askForLogin(socket);
      await acceptLogin(socket);
    } else {
      await receive(socket, createHelloMessage());
    }
    await answerStructureRequests(socket);
    expect(requestsOf(socket, ContainerType.eGetterRequest).length).toBeGreaterThan(0);
    expect(requestsOf(socket, ContainerType.eSetterRequest)).toEqual([]);
    expect(signal.setValue(6)).toBe(true);
    expect(requestsOf(socket, ContainerType.eSetterRequest).length).toBe(1);
  });

  test('does not lose the search for a node that has a new id afterwards', async () => {
    await connectAndSubscribe();
    const app = await client.find('App');
    const found = jest.fn();
    sockets[0].readyState = 3; // CLOSED
    app.child('Limit').then(found, found);
    const socket = await loseConnection();
    await askForLogin(socket);
    await pass(SLOW_MS);
    await acceptLogin(socket);
    await answerStructureRequests(socket, { signal: LIMIT_ID, limit: SIGNAL_ID });
    expect(found).toHaveBeenCalledTimes(1);
    expect(found.mock.calls[0][0].name()).toBe('Limit');
  });

  test('that is cancelled fails the connection', async () => {
    const failed = jest.fn();
    client.root().catch(failed);
    await pass();
    await askForLogin(sockets[0]);
    logIn.cancel();
    await pass(61000);
    expect(failed).toHaveBeenCalled();
  });

  test('without an answer of the server makes the page connect again', async () => {
    await connectAndSubscribe();
    const socket = await loseConnection();
    await askForLogin(socket);
    await pass(SLOW_MS);
    logIn();
    await pass(200000);
    expect(sockets.length).toBe(3);
  });

  test('is not needed for the values after the structure was not received in time', async () => {
    const { values } = await connectAndSubscribe();
    const unanswered = await loseConnection();
    await receive(unanswered, createHelloMessage());
    await pass(40000);
    const socket = await loseConnection();
    await receive(socket, createHelloMessage());
    await answerStructureRequests(socket);
    await expectValues(socket, values);
  });

  test('that the server ends goes on in the next connection', async () => {
    const { values } = await connectAndSubscribe();
    let socket;
    for (let minute = 0; minute < 3; minute++) {
      socket = await loseConnection();
      await askForLogin(socket);
      await pass(60000);
    }
    expect(listener.credentialsRequested).toHaveBeenCalledTimes(2); // the form of the second login stays open
    await acceptLogin(socket);
    expect(sockets.slice(1, -1).map(s => s.sent)).toEqual([[], []]);
    await answerStructureRequests(socket);
    await expectValues(socket, values);
  });

  describe('to another application', () => {
    const SERVICE_ID = 1;
    const services = createServicesNotification([createStudioApiServiceInfo(SERVICE_ID, 'Plant', '10.0.0.1', '7690')]);
    const messages = kind => sockets[0].sent.map(buffer => protocol.Container.decode(buffer))
      .flatMap(container => container.serviceMessage).filter(message => message.kind === kind);
    const connects = () => messages(ServiceMessageKind.eConnect);
    const sendFromPlant = (kind, payload) =>
      receive(sockets[0], createServiceMessage(SERVICE_ID, connects().slice(-1)[0].instanceId, kind, payload));

    async function connectToPlant() {
      client.root().catch(() => {});
      await pass();
      await receive(sockets[0], createHelloMessage());
      await receive(sockets[0], services);
      await receive(sockets[0], createSystemStructureResponse('System', [
        { name: 'Plant', nodeId: APP_ID, isLocal: false, nodeType: CDPNodeType.CDP_APPLICATION, serverAddr: '10.0.0.1',
          serverPort: 7690 }
      ]));
      await openPlantLogin();
    }

    async function openPlantLogin() {
      await sendFromPlant(ServiceMessageKind.eConnected);
      await sendFromPlant(ServiceMessageKind.eData, createHelloMessage({ challenge: new Uint8Array(16) }));
    }

    test('goes on after that application has ended it', async () => {
      await connectToPlant();
      for (let count = 1; count <= 3; count++) {
        expect(connects().length).toBe(count);
        await pass(60000);
        await sendFromPlant(ServiceMessageKind.eDisconnect);
        await pass(1000); // without a new list of services
        await openPlantLogin();
      }
      expect(listener.credentialsRequested).toHaveBeenCalledTimes(1);

      logIn();
      while (!messages(ServiceMessageKind.eData).length)
        await new Promise(resolve => realSetImmediate(resolve));
      expect(messages(ServiceMessageKind.eData).map(m => m.instanceId)).toEqual([connects()[3].instanceId]);
    });

    test('waits for the list of services when the connection is refused', async () => {
      await connectToPlant();
      await sendFromPlant(ServiceMessageKind.eDisconnect);
      await pass(1000);
      await sendFromPlant(ServiceMessageKind.eDisconnect); // as for a locked page
      await pass(60000);
      expect(connects().length).toBe(2);
      await receive(sockets[0], services);
      expect(connects().length).toBe(3);
    });

    test('is not opened again by itself when the user has cancelled it', async () => {
      await connectToPlant();
      logIn.cancel();
      await pass();
      await sendFromPlant(ServiceMessageKind.eDisconnect);
      await pass(60000);
      expect(connects().length).toBe(1);
    });
  });
});
