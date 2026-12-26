/**
 * Reauthentication Flow Tests
 *
 * Tests the reauthentication flow when:
 * 1. Server sends eRemoteError with eAUTH_RESPONSE_EXPIRED
 * 2. Server sends eReauthResponse with non-granted result
 */

global.WebSocket = require('ws');
const studio = require('../index');
const fakeData = require('./fakeData');

const { protocol } = studio;
const {
  ContainerType,
  CDPNodeType,
  CDPValueType,
  AuthResultCode,
  createHelloMessage,
  createSystemStructureResponse,
  createAuthResponse,
  createRemoteError,
  createReauthResponse,
  createSingleGetterResponse,
  createMockWebSocketFactory
} = fakeData;

// RemoteErrorCode.eAUTH_RESPONSE_EXPIRED = 1
const eAUTH_RESPONSE_EXPIRED = 1;

describe('Reauthentication - Auth Response Expired Error', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('should request credentials when receiving AUTH_RESPONSE_EXPIRED error', async () => {
    const originalWebSocket = global.WebSocket;
    const { MockWebSocket, instances } = createMockWebSocketFactory();
    global.WebSocket = MockWebSocket;

    try {
      const credentialsCalled = jest.fn().mockResolvedValue({
        Username: 'testuser',
        Password: 'newpassword'
      });

      const notificationListener = {
        credentialsRequested: credentialsCalled
      };

      const client = new studio.api.Client('ws://127.0.0.1:7689', notificationListener, false);

      // Trigger connection
      const rootPromise = client.root();
      await jest.advanceTimersByTimeAsync(10);

      expect(instances.length).toBe(1);
      const ws = instances[0];

      // Complete handshake without initial auth (no challenge)
      ws.simulateMessage(createHelloMessage({ compatVersion: 4 }));
      await jest.advanceTimersByTimeAsync(10);

      ws.simulateMessage(createSystemStructureResponse('TestSystem', [
        { name: 'App1', nodeId: 100, isLocal: true, nodeType: CDPNodeType.CDP_APPLICATION }
      ]));
      await jest.advanceTimersByTimeAsync(10);

      const root = await rootPromise;
      expect(root).toBeDefined();

      // No credentials should have been requested yet
      expect(credentialsCalled).toHaveBeenCalledTimes(0);

      // Now simulate session expiry - server sends AUTH_RESPONSE_EXPIRED error
      const newChallenge = new Uint8Array([16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
      ws.simulateMessage(createRemoteError(0, eAUTH_RESPONSE_EXPIRED, 'Session expired', newChallenge));
      await jest.advanceTimersByTimeAsync(200);

      // Should have requested credentials for reauth
      expect(credentialsCalled).toHaveBeenCalledTimes(1);

      // Verify the request has correct result code indicating reauth needed
      const request = credentialsCalled.mock.calls[0][0];
      expect(request.userAuthResult().code()).toBe(protocol.AuthResultCode.eReauthenticationRequired);

    } finally {
      global.WebSocket = originalWebSocket;
    }
  });

  test('should NOT request credentials for other error types', async () => {
    const originalWebSocket = global.WebSocket;
    const { MockWebSocket, instances } = createMockWebSocketFactory();
    global.WebSocket = MockWebSocket;

    try {
      const credentialsCalled = jest.fn().mockResolvedValue({
        Username: 'testuser',
        Password: 'password'
      });

      const notificationListener = {
        credentialsRequested: credentialsCalled
      };

      const client = new studio.api.Client('ws://127.0.0.1:7689', notificationListener, false);

      // Trigger connection
      const rootPromise = client.root();
      await jest.advanceTimersByTimeAsync(10);

      const ws = instances[0];

      // Complete handshake without auth (no challenge)
      ws.simulateMessage(createHelloMessage({ compatVersion: 4 }));
      await jest.advanceTimersByTimeAsync(10);

      ws.simulateMessage(createSystemStructureResponse('TestSystem', [
        { name: 'App1', nodeId: 100, isLocal: true, nodeType: CDPNodeType.CDP_APPLICATION }
      ]));
      await jest.advanceTimersByTimeAsync(10);

      await rootPromise;

      // No credentials should be requested (no auth required)
      expect(credentialsCalled).toHaveBeenCalledTimes(0);

      // Send a different error type (e.g., NODE_NOT_FOUND = 60)
      ws.simulateMessage(createRemoteError(999, 60, 'Node not found'));
      await jest.advanceTimersByTimeAsync(100);

      // Should still not request credentials for non-auth errors
      expect(credentialsCalled).toHaveBeenCalledTimes(0);

    } finally {
      global.WebSocket = originalWebSocket;
    }
  });
});

describe('Reauthentication - Reauth Response Handling', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('should request credentials again when reauth response fails', async () => {
    const originalWebSocket = global.WebSocket;
    const { MockWebSocket, instances } = createMockWebSocketFactory();
    global.WebSocket = MockWebSocket;

    try {
      const credentialsCalled = jest.fn().mockResolvedValue({
        Username: 'testuser',
        Password: 'wrongpassword'
      });

      const notificationListener = {
        credentialsRequested: credentialsCalled
      };

      const client = new studio.api.Client('ws://127.0.0.1:7689', notificationListener, false);

      const rootPromise = client.root();
      await jest.advanceTimersByTimeAsync(10);

      const ws = instances[0];

      // Complete handshake without initial auth
      ws.simulateMessage(createHelloMessage({ compatVersion: 4 }));
      await jest.advanceTimersByTimeAsync(10);

      ws.simulateMessage(createSystemStructureResponse('TestSystem', [
        { name: 'App1', nodeId: 100, isLocal: true, nodeType: CDPNodeType.CDP_APPLICATION }
      ]));
      await jest.advanceTimersByTimeAsync(10);

      await rootPromise;

      // Trigger reauth via AUTH_RESPONSE_EXPIRED
      const newChallenge = new Uint8Array([16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
      ws.simulateMessage(createRemoteError(0, eAUTH_RESPONSE_EXPIRED, 'Session expired', newChallenge));
      await jest.advanceTimersByTimeAsync(200);

      // First reauth credential request
      expect(credentialsCalled).toHaveBeenCalledTimes(1);
      credentialsCalled.mockClear();

      // Server rejects the reauth
      ws.simulateMessage(createReauthResponse(AuthResultCode.eInvalidChallengeResponse, 'Invalid password'));
      await jest.advanceTimersByTimeAsync(200);

      // Should request credentials again after failed reauth
      expect(credentialsCalled).toHaveBeenCalledTimes(1);

    } finally {
      global.WebSocket = originalWebSocket;
    }
  });

  test('should NOT request credentials when reauth succeeds', async () => {
    const originalWebSocket = global.WebSocket;
    const { MockWebSocket, instances } = createMockWebSocketFactory();
    global.WebSocket = MockWebSocket;

    try {
      const credentialsCalled = jest.fn().mockResolvedValue({
        Username: 'testuser',
        Password: 'correctpassword'
      });

      const notificationListener = {
        credentialsRequested: credentialsCalled
      };

      const client = new studio.api.Client('ws://127.0.0.1:7689', notificationListener, false);

      const rootPromise = client.root();
      await jest.advanceTimersByTimeAsync(10);

      const ws = instances[0];

      // Complete handshake without initial auth (no challenge)
      ws.simulateMessage(createHelloMessage({ compatVersion: 4 }));
      await jest.advanceTimersByTimeAsync(10);

      ws.simulateMessage(createSystemStructureResponse('TestSystem', [
        { name: 'App1', nodeId: 100, isLocal: true, nodeType: CDPNodeType.CDP_APPLICATION }
      ]));
      await jest.advanceTimersByTimeAsync(10);

      await rootPromise;

      // No credentials should have been requested yet (no auth required)
      expect(credentialsCalled).toHaveBeenCalledTimes(0);

      // Trigger reauth via AUTH_RESPONSE_EXPIRED
      const newChallenge = new Uint8Array([16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
      ws.simulateMessage(createRemoteError(0, eAUTH_RESPONSE_EXPIRED, 'Session expired', newChallenge));
      await jest.advanceTimersByTimeAsync(200);

      // Reauth credential request
      expect(credentialsCalled).toHaveBeenCalledTimes(1);
      credentialsCalled.mockClear();

      // Server accepts reauth
      ws.simulateMessage(createReauthResponse(AuthResultCode.eGranted, 'Reauthentication successful'));
      await jest.advanceTimersByTimeAsync(200);

      // Should NOT request credentials again after successful reauth
      expect(credentialsCalled).toHaveBeenCalledTimes(0);

    } finally {
      global.WebSocket = originalWebSocket;
    }
  });
});

describe('Reauthentication - Permissions of the user', () => {
  const eValueIsReadOnly = protocol.InfoFlags.eValueIsReadOnly;
  const VALUE_ID = 101;
  const APP_ID = 100;
  const originalWebSocket = global.WebSocket;
  let ws;
  let client;
  let value;
  let username;
  let credentialsRequested;

  let instances;

  async function settle() { // lets the received messages and the promises be handled, which needs no timers
    for (let i = 0; i < 10; i++)
      await new Promise(resolve => setImmediate(resolve));
  }

  async function until(isDone) { // the login digests take their time
    while (!isDone())
      await new Promise(resolve => setTimeout(resolve, 1));
  }

  function sentContainers(messageType) {
    return ws.sent
      .map(message => protocol.Container.decode(new Uint8Array(message)))
      .filter(container => container.messageType === messageType);
  }

  function structureRequests() {
    return sentContainers(ContainerType.eStructureRequest)
      .map(container => container.structureRequest.length ? container.structureRequest[0] : 0);
  }

  function createStructure(nodeId, flags, isValueVisible) {
    const app = { nodeId: APP_ID, name: 'App1', isLocal: true, nodeType: CDPNodeType.CDP_APPLICATION };
    const property = { nodeId: VALUE_ID, name: 'Value', nodeType: CDPNodeType.CDP_PROPERTY,
                       valueType: CDPValueType.eDOUBLE, flags };
    return protocol.Container.encode(protocol.Container.create({
      messageType: ContainerType.eStructureResponse,
      structureResponse: [nodeId === APP_ID ? { info: app, node: isValueVisible ? [{ info: property }] : [] } : { info: property }]
    })).finish();
  }

  /** Answers the structure requests as for a user with the given flags for Value, who may see it or not. */
  async function answerStructureRequests(flags, isValueVisible = true) {
    for (let answered = 0; answered < structureRequests().length; answered++) {
      const nodeId = structureRequests()[answered];
      if (nodeId === 0)
        ws.simulateMessage(createSystemStructureResponse('TestSystem', [
          { name: 'App1', nodeId: APP_ID, isLocal: true, nodeType: CDPNodeType.CDP_APPLICATION }
        ]));
      else if (nodeId === APP_ID || isValueVisible)
        ws.simulateMessage(createStructure(nodeId, flags, isValueVisible));
      await settle();
    }
  }

  function lockSession(challenge = new Uint8Array(16)) {
    ws.simulateMessage(createRemoteError(0, eAUTH_RESPONSE_EXPIRED, 'Session expired', challenge));
    return settle();
  }

  async function logInAfterIdleLock(name, resultCode = AuthResultCode.eGranted) {
    username = name;
    ws.sent.length = 0;
    await lockSession();
    await until(() => sentContainers(ContainerType.eReauthRequest).length > 0);
    ws.simulateMessage(createReauthResponse(resultCode, ''));
    await settle();
  }

  async function logInToSocket(index) {
    await until(() => instances.length > index);
    await new Promise(resolve => setTimeout(resolve, 5)); // the mock socket opens
    ws = instances[index];
    ws.sent.length = 0;
    ws.simulateMessage(createHelloMessage({ compatVersion: 4, challenge: new Uint8Array(16) }));
    await until(() => ws.sent.length > 0);
    ws.sent.length = 0; // the AuthRequest is not a Container
    ws.simulateMessage(createAuthResponse(AuthResultCode.eGranted, ''));
    await settle();
  }

  async function connect(user, { isValueVisible = true, autoConnect = false } = {}) {
    username = user;
    const factory = createMockWebSocketFactory();
    instances = factory.instances;
    global.WebSocket = factory.MockWebSocket;
    credentialsRequested = jest.fn(async () => ({ Username: username, Password: 'password' }));
    client = new studio.api.Client('ws://127.0.0.1:7689', { credentialsRequested }, autoConnect);
    const root = client.root();
    await logInToSocket(0);
    await answerStructureRequests(eValueIsReadOnly, isValueVisible);
    await root;
  }

  async function findValue(flags, isValueVisible = true) {
    ws.sent.length = 0;
    const outcome = client.find('App1.Value').then(node => ({ node }), error => ({ error }));
    await settle();
    await answerStructureRequests(flags, isValueVisible);
    return outcome;
  }

  beforeEach(async () => {
    await connect('observer');
    value = (await findValue(eValueIsReadOnly)).node;
  });

  afterEach(() => {
    client.close();
    global.WebSocket = originalWebSocket;
  });

  test('should read the permissions again when another user logs in', async () => {
    expect(value.info().flags & eValueIsReadOnly).toBeTruthy();

    await logInAfterIdleLock('operator');
    await answerStructureRequests(0);

    expect(value.info().flags & eValueIsReadOnly).toBeFalsy();
    expect(value.isValid()).toBe(true);
  });

  test('should read the permissions again when the password of the other user expires soon', async () => {
    await logInAfterIdleLock('operator', AuthResultCode.eGrantedPasswordWillExpireSoon);

    expect(structureRequests()).toEqual([0, APP_ID, VALUE_ID]);
  });

  test('should not read the structure again when the same user logs in', async () => {
    await logInAfterIdleLock('Observer'); // user names are not case sensitive

    expect(structureRequests()).toEqual([]);
  });

  test('should not read the structure again when the login of another user fails', async () => {
    await logInAfterIdleLock('operator', AuthResultCode.eInvalidChallengeResponse);

    expect(structureRequests()).toEqual([]);
  });

  test('should tell that a value is read-only when it is written', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const isWritable = value.setValue(5);

    expect(isWritable).toBe(false);
    expect(value.lastValue()).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('App1.Value');

    value.setValue(6);
    expect(warn).toHaveBeenCalledTimes(1); // once for each time the permissions are read
    warn.mockRestore();
  });

  test('should send a write to a read-only value, as the server decides', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    ws.sent.length = 0;

    value.setValue(5);

    const container = protocol.Container.decode(new Uint8Array(ws.sent[0]));
    expect(container.messageType).toBe(ContainerType.eSetterRequest);
    warn.mockRestore();
  });

  test('should write a value that is not read-only without a warning', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await logInAfterIdleLock('operator');
    await answerStructureRequests(0);

    expect(value.setValue(5)).toBe(true);
    expect(value.lastValue()).toBe(5);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  test('should tell that a value is not written while the session is locked', async () => {
    await logInAfterIdleLock('operator');
    await answerStructureRequests(0);
    value.setValue(5);
    credentialsRequested.mockReturnValueOnce(new Promise(() => {})); // the user has not answered yet
    await lockSession();

    expect(value.setValue(6)).toBe(false);
    expect(value.lastValue()).toBe(5);
  });

  test('should answer the last challenge when a write was refused while the user logs in', async () => {
    const firstChallenge = new Uint8Array(16).fill(1);
    const lastChallenge = new Uint8Array(16).fill(2);
    const credentials = { Username: 'observer', Password: 'password' };
    const callsBefore = credentialsRequested.mock.calls.length;
    let logIn;
    credentialsRequested.mockReturnValueOnce(new Promise(resolve => { logIn = () => resolve(credentials); }));
    ws.sent.length = 0;

    await lockSession(firstChallenge);
    await lockSession(lastChallenge); // the server refuses the write with a new challenge
    logIn();
    await until(() => sentContainers(ContainerType.eReauthRequest).length > 0);

    const expected = await protocol.CreateAuthRequest(credentials, lastChallenge);
    const [request] = sentContainers(ContainerType.eReauthRequest);
    expect(Buffer.from(request.reAuthRequest.challengeResponse[0].response))
      .toEqual(Buffer.from(expected.challengeResponse[0].response));
    expect(credentialsRequested).toHaveBeenCalledTimes(callsBefore + 1);
  });

  test('should find nodes while the structure is read again for another user', async () => {
    client.close();
    await connect('observer'); // nothing was found yet
    await logInAfterIdleLock('operator');
    const applications = [];
    (await client.root()).forEachChild(app => applications.push(app.name()));
    const find = client.find('App1.Value');
    await settle();
    await answerStructureRequests(0);

    expect(applications).toEqual(['App1']);
    expect((await find).info().flags & eValueIsReadOnly).toBeFalsy();
  });

  test('should find a node that only the next user may see', async () => {
    client.close();
    await connect('observer', { isValueVisible: false });
    expect((await findValue(0, false)).error).toBeDefined();

    await logInAfterIdleLock('operator');
    const find = client.find('App1.Value'); // before the structure for the operator has arrived
    await settle();
    await answerStructureRequests(0);

    expect((await find).isValid()).toBe(true);
  });

  test('should continue the subscriptions of a node that was hidden from another user', async () => {
    const values = [];
    value.subscribeToValues(newValue => values.push(newValue));

    await logInAfterIdleLock('guest');
    await answerStructureRequests(0, false);
    expect(value.isValid()).toBe(false);
    expect((await findValue(0, false)).error).toBeDefined();

    await logInAfterIdleLock('operator');
    await answerStructureRequests(0);
    expect(value.isValid()).toBe(true);
    expect(sentContainers(ContainerType.eGetterRequest)).toHaveLength(1);
    ws.simulateMessage(createSingleGetterResponse(VALUE_ID, 7));
    await settle();
    expect(values).toEqual([7]);
    expect((await findValue(0)).node.isValid()).toBe(true);
  });

  test('should handle the structure of a node that was hidden meanwhile', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    await logInAfterIdleLock('guest');
    await answerStructureRequests(0, false);

    ws.simulateMessage(createStructure(VALUE_ID, 0, true));
    await settle();

    expect(log.mock.calls.flat().join()).not.toContain('Container Error');
    log.mockRestore();
  });

  test('should continue subscriptions when the connection is lost while reading for another user', async () => {
    client.close();
    await connect('observer', { autoConnect: true });
    const values = [];
    (await findValue(eValueIsReadOnly)).node.subscribeToValues(newValue => values.push(newValue));
    await logInAfterIdleLock('operator');

    ws.onclose({ code: 1006 });
    await logInToSocket(1); // after the reconnect delay of about a second
    await answerStructureRequests(0);

    expect(sentContainers(ContainerType.eGetterRequest).length).toBeGreaterThan(0);
    ws.simulateMessage(createSingleGetterResponse(VALUE_ID, 7));
    await settle();
    expect(values).toEqual([7]);
  });
});
