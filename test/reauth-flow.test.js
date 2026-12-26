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

  function settle() { // lets the login digests and the promises finish
    return new Promise(resolve => setTimeout(resolve, 20));
  }

  function structureRequests() {
    return ws.sent
      .map(message => protocol.Container.decode(new Uint8Array(message)))
      .filter(container => container.messageType === ContainerType.eStructureRequest)
      .map(container => container.structureRequest.length ? container.structureRequest[0] : 0);
  }

  function createStructure(nodeId, flags) {
    const app = { nodeId: APP_ID, name: 'App1', isLocal: true, nodeType: CDPNodeType.CDP_APPLICATION };
    const property = { nodeId: VALUE_ID, name: 'Value', nodeType: CDPNodeType.CDP_PROPERTY,
                       valueType: CDPValueType.eDOUBLE, flags };
    return protocol.Container.encode(protocol.Container.create({
      messageType: ContainerType.eStructureResponse,
      structureResponse: [nodeId === APP_ID ? { info: app, node: [{ info: property }] } : { info: property }]
    })).finish();
  }

  async function answerStructureRequests(flags) {
    for (let answered = 0; answered < structureRequests().length; answered++) {
      const nodeId = structureRequests()[answered];
      if (nodeId === 0)
        ws.simulateMessage(createSystemStructureResponse('TestSystem', [
          { name: 'App1', nodeId: APP_ID, isLocal: true, nodeType: CDPNodeType.CDP_APPLICATION }
        ]));
      else
        ws.simulateMessage(createStructure(nodeId, flags));
      await settle();
    }
  }

  async function logInAfterIdleLock(name, resultCode = AuthResultCode.eGranted) {
    username = name;
    ws.sent.length = 0;
    ws.simulateMessage(createRemoteError(0, eAUTH_RESPONSE_EXPIRED, 'Session expired', new Uint8Array(16)));
    await settle();
    ws.simulateMessage(createReauthResponse(resultCode, ''));
    await settle();
  }

  beforeEach(async () => {
    const { MockWebSocket, instances } = createMockWebSocketFactory();
    global.WebSocket = MockWebSocket;
    username = 'observer';
    client = new studio.api.Client('ws://127.0.0.1:7689', {
      credentialsRequested: async () => ({ Username: username, Password: 'password' })
    }, false);
    const find = client.find('App1.Value');
    await settle();
    ws = instances[0];
    ws.simulateMessage(createHelloMessage({ compatVersion: 4, challenge: new Uint8Array(16) }));
    await settle();
    ws.sent.length = 0; // the AuthRequest is not a Container
    ws.simulateMessage(createAuthResponse(AuthResultCode.eGranted, ''));
    await settle();
    await answerStructureRequests(eValueIsReadOnly);
    value = await find;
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

    expect(structureRequests()).toEqual([0]);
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
});
