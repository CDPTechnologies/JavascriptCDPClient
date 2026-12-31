var protobuf; // resolved at runtime – see initEnvironment()

(function initEnvironment() {
  const isNode = (typeof process !== 'undefined') && process.versions && process.versions.node && (typeof window === 'undefined');

  if (isNode) {
    // ──────────────────────────────── Node.js ──────────────────────────────
    try {
      protobuf = require('protobufjs');
    } catch (e) {
      console.error('[studioapi] Error loading protobufjs:', e.message);
      throw new Error('[studioapi] Missing dependency "protobufjs" in Node.js: ' + e.message);
    }

    try {
      if (typeof globalThis.p === 'undefined') {
        globalThis.p = require('./studioapi.proto.js');
      }
    } catch (e) {
      throw new Error('[studioapi] Unable to load "./studioapi.proto.js"');
    }

    const g = globalThis;

    if (typeof g.WebSocket === 'undefined') {
      try { g.WebSocket = require('ws'); } catch (_) { /* optional */ }
    }

    if (!g.crypto || !g.crypto.subtle) {
      try { g.crypto = require('crypto').webcrypto; } catch (_) { /* optional */ }
    }

    if (typeof g.TextEncoder === 'undefined' || typeof g.TextDecoder === 'undefined') {
      try {
        const util = require('util');
        g.TextEncoder = util.TextEncoder;
        g.TextDecoder = util.TextDecoder;
      } catch (_) { /* optional */ }
    }

    if (typeof g.URL === 'undefined') {
      try { g.URL = require('url').URL; } catch (_) { /* optional */ }
    }

    if (typeof g.location === 'undefined') {
      g.location = { protocol: 'ws:' };
    }
  } else {
    // ─────────────────────────────── Browser ───────────────────────────────
    if (typeof window !== 'undefined') {
      protobuf = window.protobuf;
    } else {
      throw new Error('[studioapi] Neither Node.js nor Browser environment detected properly');
    }
  }
})();

/**
 * The studio namespace.
 * @exports studio
 * @namespace
 * @expose
 */
var studio = (function() {
  return {};
})();


/**
 * The studio.protocol namespace.
 * @exports studio.protocol
 * @namespace
 */
studio.protocol = (function(ProtoBuf) {
  var obj = {};
  var root = ProtoBuf.parse(globalThis.p).root;

  obj.Hello = root.lookupType("Hello");
  obj.AuthRequest = root.lookupType("AuthRequest");
  obj.AuthRequestChallengeResponse = root.lookupType("AuthRequest.ChallengeResponse");
  obj.AdditionalChallengeResponseRequired = root.lookupType("AdditionalChallengeResponseRequired");
  obj.AuthResponse = root.lookupType("AuthResponse");
  obj.AuthResultCode = root.lookupEnum("AuthResponse.AuthResultCode").values;
  obj.Container = root.lookupType("Container");
  obj.ContainerType = root.lookupEnum("Container.Type").values;
  obj.Error = root.lookupType("Error");
  obj.RemoteErrorCode = root.lookupEnum("RemoteErrorCode").values;
  obj.CDPNodeType = root.lookupEnum("CDPNodeType").values;
  obj.CDPValueType = root.lookupEnum("CDPValueType").values;
  obj.Info = root.lookupType("Info");
  obj.InfoFlags = root.lookupEnum("Info.Flags").values;
  obj.Node = root.lookupType("Node");
  obj.VariantValue = root.lookupType("VariantValue");
  obj.ValueRequest = root.lookupType("ValueRequest");
  obj.EventRequest = root.lookupType("EventRequest");
  obj.EventInfo = root.lookupType("EventInfo");
  obj.EventCode = root.lookupEnum("EventInfo.CodeFlags").values;
  obj.EventStatus = {
    eStatusOK: 0x0,
    eNotifySet: 0x1,
    eWarningSet: 0x10,
    eLowLevelSet: 0x20,
    eHighLevelSet: 0x40,
    eErrorSet: 0x100,
    eLowLowLevelSet: 0x200,
    eHighHighLevelSet: 0x400,
    eEmergencySet: 0x800,
    eValueForced: 0x1000,
    eRepeatBlocked: 0x2000,
    eProcessBlocked: 0x4000,
    eOperatorBlocked: 0x8000,
    eNotifyUnacked: 0x10000,
    eWarningUnacked: 0x100000,
    eErrorUnacked: 0x1000000,
    eEmergencyUnacked: 0x8000000,
    eDisabled: 0x20000000,
    eSignalFault: 0x40000000,
    eComponentSuspended: 0x80000000
  };
  obj.ChildAdd = root.lookupType("ChildAdd");
  obj.ChildRemove = root.lookupType("ChildRemove");
  obj.ServicesRequest = root.lookupType("ServicesRequest");
  obj.ServicesNotification = root.lookupType("ServicesNotification");
  obj.ServiceInfo = root.lookupType("ServiceInfo");
  obj.ServiceMessage = root.lookupType("ServiceMessage");
  obj.ServiceMessageKind = root.lookupEnum("ServiceMessage.Kind").values;

  obj.valueToVariant = function (variantValue, type, value) {
    switch (type) {
      case obj.CDPValueType.eDOUBLE:
        variantValue.dValue = value;
        break;
      case obj.CDPValueType.eFLOAT:
        variantValue.fValue = value;
        break;
      case obj.CDPValueType.eUINT64:
        variantValue.ui64Value = value;
        break;
      case obj.CDPValueType.eINT64:
        variantValue.i64Value = value;
        break;
      case obj.CDPValueType.eUINT:
        variantValue.uiValue = value;
        break;
      case obj.CDPValueType.eINT:
        variantValue.iValue = value;
        break;
      case obj.CDPValueType.eUSHORT:
        variantValue.usValue = value;
        break;
      case obj.CDPValueType.eSHORT:
        variantValue.sValue = value;
        break;
      case obj.CDPValueType.eUCHAR:
        variantValue.ucValue = value;
        break;
      case obj.CDPValueType.eCHAR:
        variantValue.cValue = value;
        break;
      case obj.CDPValueType.eBOOL:
        variantValue.bValue = value;
        break;
      case obj.CDPValueType.eSTRING:
        variantValue.strValue = value;
        break;
    }
  };

  obj.valueFromVariant = function(variantValue, type) {
  switch(type) {
    case obj.CDPValueType.eDOUBLE:
      return variantValue.dValue;
    case obj.CDPValueType.eFLOAT:
      return variantValue.fValue;
    case obj.CDPValueType.eUINT64:
      return variantValue.ui64Value;
    case obj.CDPValueType.eINT64:
      return variantValue.i64Value;
    case obj.CDPValueType.eUINT:
      return variantValue.uiValue;
    case obj.CDPValueType.eINT:
      return variantValue.iValue;
    case obj.CDPValueType.eUSHORT:
      return variantValue.usValue;
    case obj.CDPValueType.eSHORT:
      return variantValue.sValue;
    case obj.CDPValueType.eUCHAR:
      return variantValue.ucValue;
    case obj.CDPValueType.eCHAR:
      return variantValue.cValue;
    case obj.CDPValueType.eBOOL:
      return variantValue.bValue;
    case obj.CDPValueType.eSTRING:
      return variantValue.strValue;
    default:
      return 0;
  }
  };

  obj.appendBuffer = function ( array1, array2 ) {
    var tmp = new Uint8Array( array1.byteLength + array2.byteLength );
    tmp.set( new Uint8Array( array1 ), 0 );
    tmp.set( new Uint8Array( array2 ), array1.byteLength );
    return tmp.buffer;
  }

  /** Tells whether this page can log in: browsers offer crypto.subtle only over https and on localhost. */
  function canLogIn() {
    return typeof crypto !== 'undefined' && !!crypto.subtle;
  }

  function createInsecurePageError() {
    var error = new Error("Can not log in, as this page is not secure: the browser offers no crypto.subtle to it. "
      + "Open the page over https, or from localhost.");
    error.code = 'LOGIN_NEEDS_SECURE_PAGE';
    return error;
  }

  obj.CreateAuthRequest = function (dict, challenge) {
    return new Promise(function(resolve, reject) {
      if (!canLogIn()) {
        reject(createInsecurePageError());
        return;
      }
      var authReq = obj.AuthRequest.create();
      var username = dict.Username || '';
      var password = dict.Password || '';
      var credentials = new TextEncoder().encode(username.toLowerCase() + ':' + password); // encode to utf-8 byte array
      authReq.userId = username.toLowerCase();
      crypto.subtle.digest('SHA-256', credentials.buffer)
        .then(function(digest) {
          var colon = new Uint8Array([':'.charCodeAt(0)]);
          var buffer = obj.appendBuffer(obj.appendBuffer(challenge, colon), digest);
          return crypto.subtle.digest('SHA-256', buffer)
        })
        .then(function(challenge_digest) {
          var response = obj.AuthRequestChallengeResponse.create();
          response.type = "PasswordHash";
          response.response = new Uint8Array(challenge_digest);
          authReq.challengeResponse = [];
          authReq.challengeResponse.push(response);
          resolve(authReq);
        })
        .catch(function(err){
          reject(err)
        });
    });
  }

  function ErrorHandler(){
    this.name = "Error";
    this.handle = function(message){
      return new Promise(function(resolve, reject) {
        console.log("ProtocolError: "+message+"\n");
        resolve(this);
      }.bind(this));
    }.bind(this);
  }

  // Minimum compat version required for proxy protocol support
  const PROXY_MIN_COMPAT_VERSION = 4;
  obj.PROXY_MIN_COMPAT_VERSION = PROXY_MIN_COMPAT_VERSION;

  // Create encoded ServicesRequest container bytes for proxy protocol
  obj.createServicesRequestBytes = function() {
    var servicesReq = obj.Container.create();
    servicesReq.messageType = obj.ContainerType.eServicesRequest;
    servicesReq.servicesRequest = obj.ServicesRequest.create({
      subscribe: true,
      inactivityResendInterval: 120
    });
    return obj.Container.encode(servicesReq).finish();
  };

  // Helper to send ServicesRequest for proxy protocol (compat >= 4)
  function sendServicesRequest(socket, metadata) {
    if (metadata.compatVersion >= PROXY_MIN_COMPAT_VERSION) {
      socket.send(obj.createServicesRequestBytes());
    }
  }

  function ContainerHandler(onContainer, onError, metadata){
    this.name = "Container";
    this.metadata = metadata;
    this.handle = function(message){
      return new Promise(function(resolve, reject) {

        try {
          var container = obj.Container.decode(new Uint8Array(message));
        } catch (err) {
          console.log("Container Error: "+err+"\n");
          onError();
          return resolve(new ErrorHandler());
        }
        onContainer(container, metadata);
        resolve(this);
      }.bind(this));
    }.bind(this);
  }

  /** Tells whether the result code of an AuthResponse means that the user is logged in. */
  obj.isLoginGranted = function(resultCode) {
    return resultCode == obj.AuthResultCode.eGranted || resultCode == obj.AuthResultCode.eGrantedPasswordWillExpireSoon;
  };

  function AuthHandler(socket, metadata, credentialsRequested, onContainer, onError){
    this.name = "AuthResponse";
    this.metadata = metadata;

    this.sendAuthRequest = function(userAuthResult){
      var request = new studio.api.Request(this.metadata.systemName, this.metadata.applicationName, this.metadata.cdpVersion, metadata.systemUseNotification, userAuthResult);

      credentialsRequested(request)
        .then(function(dict){
          return obj.CreateAuthRequest(dict, metadata.challenge);
        })
        .then(function(request){
          metadata.requestedUserId = request.userId;
          socket.send(obj.AuthRequest.encode(request).finish());
        })
        .catch(function(err){
          console.log("Authentication cancelled.", err)
        });
    }.bind(this);

    this.handle = function(message){
      return new Promise(function(resolve, reject) {

        try {
          var authResponse = obj.AuthResponse.decode(new Uint8Array(message));
        } catch (err) {
          console.log("AuthResponse Error: "+err+"\n");
          onError();
          return resolve(new ErrorHandler());
        }

        if (obj.isLoginGranted(authResponse.resultCode))
        {
          metadata.userId = metadata.requestedUserId;
          var container = obj.Container.create();
          container.messageType = obj.ContainerType.eStructureRequest;
          socket.send(obj.Container.encode(container).finish());
          sendServicesRequest(socket, metadata);
          resolve(new ContainerHandler(onContainer, onError, metadata));
        } else {
          console.log("Unable to login with existing user, password.", authResponse.resultText);
          var userAuthResult = new studio.api.UserAuthResult(authResponse.resultCode, authResponse.resultText);
          this.sendAuthRequest(userAuthResult);
          resolve(this);
        }
      }.bind(this));
    }.bind(this);
  }

  function HelloHandler(socket, notificationListener, onContainer, onError, onLoginImpossible){
    this.name = "Hello";

    this.handle = function(message){
      return new Promise(function(resolve, reject) {
        try {
          var hello = obj.Hello.decode(new Uint8Array(message));
        } catch (err) {
          console.log("Hello Error: "+err+"\n");
          onError();
          return resolve(new ErrorHandler());
        }

        function applicationAcceptanceRequested(request){
          return new Promise(function(resolve, reject) {
            if (request.systemUseNotification()) {
              // In browser, use window.confirm; in Node.js, auto-accept
              if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
                window.confirm(metadata.systemUseNotification) ? resolve() : reject();
              } else {
                // Node.js: auto-accept system use notification
                console.log("System use notification: " + metadata.systemUseNotification);
                resolve();
              }
            } else {
              resolve();
            }
          });
        }

        var metadata = {}
        metadata.systemName = hello.systemName;
        metadata.applicationName = hello.applicationName;
        metadata.cdpVersion = hello.cdpVersionMajor + '.' + hello.cdpVersionMinor + '.' + hello.cdpVersionPatch;
        metadata.systemUseNotification = hello.systemUseNotification;
        metadata.challenge = hello.challenge;
        metadata.compatVersion = hello.compatVersion;

        var request = new studio.api.Request(metadata.systemName, metadata.applicationName, metadata.cdpVersion, metadata.systemUseNotification, null);
        var applicationAccepted = {}

        if (notificationListener && notificationListener.applicationAcceptanceRequested)
          applicationAccepted = notificationListener.applicationAcceptanceRequested;
        else
          applicationAccepted = applicationAcceptanceRequested;

        applicationAccepted(request)
          .then(function(){
            if (hello.challenge && hello.challenge.length) {
              if (!notificationListener || !notificationListener.credentialsRequested)
              {
                console.log("No notificationListener.credentialsRequested callback provided to studio.api.Client constructor. Can't authenticate connection!");
                resolve(new ErrorHandler());
                return;
              }
              if (!canLogIn()) {
                resolve(new ErrorHandler());
                onLoginImpossible(createInsecurePageError());
                return;
              }

              var authHandler = new AuthHandler(socket, metadata, notificationListener.credentialsRequested, onContainer, onError);
              var userAuthResult = new studio.api.UserAuthResult(obj.AuthResultCode.eCredentialsRequired, 'Credentials required');
              authHandler.sendAuthRequest(userAuthResult);
              resolve(authHandler);
            }
            else {
              var container = obj.Container.create();
              container.messageType = obj.ContainerType.eStructureRequest;
              socket.send(obj.Container.encode(container).finish());
              sendServicesRequest(socket, metadata);
              resolve(new ContainerHandler(onContainer, onError, metadata));
            }
          })
          .catch(function(err){
            console.error("Application acceptance failed:", err);
            resolve(this);
          }.bind(this));
      }.bind(this));
    };
  }

  obj.Handler = function(socket, notificationListener) {
    this.onContainer = undefined;
    this.onError = undefined;
    this.onLoginImpossible = undefined; // called with an Error when this page can not log in to the server
    this.onReady = undefined; // called when the server has let the client in
    var onContainer = function(container, metadata) {(this.onContainer && this.onContainer(container, metadata));}.bind(this);
    var onError = function(){(this.onError && this.onError());}.bind(this);
    var onLoginImpossible = function(error){(this.onLoginImpossible && this.onLoginImpossible(error));}.bind(this);
    var handler = new HelloHandler(socket, notificationListener, onContainer, onError, onLoginImpossible);
    var messageQueue = [];
    var processing = false;

    var processQueue = function() {
      if (processing || messageQueue.length === 0) return;
      processing = true;
      var message = messageQueue.shift();
      handler.handle(message).then(function(newHandler) {
        var isReady = newHandler.name === "Container" && newHandler !== handler;
        handler = newHandler;
        processing = false;
        if (isReady && this.onReady)
          this.onReady();
        processQueue();
      }.bind(this)).catch(function(err) {
        console.error("Handler error:", err);
        processing = false;
        processQueue();
      });
    }.bind(this);

    /** Tells whether the server has let the client in, so that it takes other messages than the login. */
    this.isReady = function() {
      return handler.name === "Container";
    };

    this.isLoginPending = function() {
      return handler.name === "AuthResponse";
    };

    this.handle = function(message){
      messageQueue.push(message);
      processQueue();
    };
  };

  return obj;
})(protobuf);

studio.protocol.SYSTEM_NODE_ID = 0;
studio.protocol.WS_PREFIX = "ws://";
studio.protocol.WSS_PREFIX = "wss://";
studio.protocol.BINARY_TYPE = "arraybuffer";


/**
 * The studio.internal namespace.
 * @exports studio.internal
 * @namespace
 */
studio.internal = (function(proto) {
  var obj = {};

  obj.structure  = {
    REMOVE: 0,
    ADD: 1,
    RECONNECT: 2,
    DISCONNECT: 3
  };

  const STRUCTURE_REQUEST_TIMEOUT_MS = 30000;
  const MAX_RECONNECT_DELAY_MS = 30000;
  const INITIAL_RECONNECT_DELAY_MS = 1000;
  const INACTIVITY_RESEND_INTERVAL_S = 120;
  const EVENT_ID_MASK = 0x0fffffff; // CDP numbers events from 1 up to this, then from 1 again
  /** How long after an event subscription request the server's history replay may arrive, in milliseconds. */
  const EVENT_REPLAY_WINDOW_MS = 10000;
  /** How long the replay window stays open after an event that came from the replay, in milliseconds. */
  const EVENT_REPLAY_WINDOW_AFTER_REPLAYED_EVENT_MS = 5000;

  /**
   * Returns the upper 32 bits of a uint64 as protobufjs decodes it: a Long, or a number where Long is not available.
   * A missing value counts as 0, as protobufjs decodes an absent field.
   */
  function uint64High(value) {
    if (value === undefined || value === null)
      return 0;
    return typeof value === 'number' ? Math.floor(value / 4294967296) : value.high >>> 0;
  }

  /** Returns the lower 32 bits of a uint64 as protobufjs decodes it, unsigned; see uint64High(). */
  function uint64Low(value) {
    if (value === undefined || value === null)
      return 0;
    return typeof value === 'number' ? value >>> 0 : value.low >>> 0;
  }

  /**
   * Compares two uint64 values as protobufjs decodes them: a Long, or a number where Long is not available.
   * Returns a negative number, zero or a positive number. Exact for Long, so nanosecond timestamps keep their
   * resolution.
   */
  function compareUint64(a, b) {
    return (uint64High(a) - uint64High(b)) || (uint64Low(a) - uint64Low(b));
  }

  /** Returns the handle of an event's sender: the upper half of the event id. */
  function senderHandle(id) {
    return uint64High(id);
  }

  /** Returns the number of an event: the lower half of the event id, of which EVENT_ID_MASK is used. */
  function eventNumber(id) {
    return uint64Low(id) & EVENT_ID_MASK;
  }

  /**
   * Tells where an event lies relative to the last event passed on from its sender.
   *
   * Keeps one entry per sender, a sender handle and a sender name: an application numbers all its events from one
   * counter, and alarms forwarded by one node, such as from OPC UA, share its handle but have names of their own.
   * @constructor
   */
  function EventDuplicateChecker() {
    /** By sender handle, then by sender name: {lastEventNumber, newestTimestamp} of the events passed on. */
    this.notifiedSenders = new Map();
  }

  /** Where an event lies relative to the last event passed on from its sender: see place(). */
  EventDuplicateChecker.Place = Object.freeze({
    New: 'New', // not passed on yet: pass it on
    Behind: 'Behind', // passed on already, as a replayed or resent event is
    FarAhead: 'FarAhead' // further ahead than FOLLOWING_NUMBER_RANGE, with a timestamp no newer
  });

  /**
   * How far ahead of the last event of its sender, in event numbers, an event with a timestamp no newer still follows
   * it. A forwarded event, such as from OPC UA, can carry an older source time than the event of its sender before
   * it, and the reprises of an acknowledged alarm keep the time of its Set. The range holds about a million events,
   * many times more than an application reports in one 15 s reprise interval.
   */
  EventDuplicateChecker.FOLLOWING_NUMBER_RANGE = 1 << 20;

  EventDuplicateChecker.prototype.findSender = function(event) {
    var sendersWithHandle = this.notifiedSenders.get(senderHandle(event.id));
    return sendersWithHandle ? sendersWithHandle.get(event.sender) : undefined;
  };

  /**
   * Returns where the event lies relative to the last event passed on from its sender, as a value of
   * EventDuplicateChecker.Place.
   *
   * An application numbers its events, reprises included, from one counter in the order it reports them, and the
   * server sends the events of a sender in that order, its history before its live events. Numbers are compared modulo
   * their range, as they wrap. An event is New if its sender is unknown, its timestamp is newer than every event passed
   * on from its sender, or its number follows the last one by at most FOLLOWING_NUMBER_RANGE: a reprise and a
   * forwarded event can keep an older time, but follow the last event closely. Otherwise the event is Behind if it has
   * the last number, or one more than half the range ahead, which lies behind, as a replayed or resent event does. The
   * rest is FarAhead: either sent before the last one, with more than half the range of events between them, or sent
   * long after it, such as an alarm's Clear many days after its Set that keeps the Set's time. The number cannot tell
   * which.
   */
  EventDuplicateChecker.prototype.place = function(event) {
    var Place = EventDuplicateChecker.Place;
    var sender = this.findSender(event);
    if (!sender || compareUint64(event.timestamp, sender.newestTimestamp) > 0)
      return Place.New;
    var ahead = (eventNumber(event.id) - sender.lastEventNumber) & EVENT_ID_MASK;
    if (ahead === 0 || ahead > (EVENT_ID_MASK >>> 1))
      return Place.Behind;
    return ahead <= EventDuplicateChecker.FOLLOWING_NUMBER_RANGE ? Place.New : Place.FarAhead;
  };

  /** Makes the event the last event passed on from its sender. */
  EventDuplicateChecker.prototype.notified = function(event) {
    var handle = senderHandle(event.id);
    var sendersWithHandle = this.notifiedSenders.get(handle);
    if (!sendersWithHandle) {
      sendersWithHandle = new Map();
      this.notifiedSenders.set(handle, sendersWithHandle);
    }
    var sender = sendersWithHandle.get(event.sender);
    if (!sender)
      sendersWithHandle.set(event.sender, { lastEventNumber: eventNumber(event.id), newestTimestamp: event.timestamp });
    else {
      sender.lastEventNumber = eventNumber(event.id);
      if (compareUint64(event.timestamp, sender.newestTimestamp) > 0)
        sender.newestTimestamp = event.timestamp;
    }
  };

  obj.EventDuplicateChecker = EventDuplicateChecker;
  obj.EVENT_REPLAY_WINDOW_MS = EVENT_REPLAY_WINDOW_MS;
  obj.EVENT_REPLAY_WINDOW_AFTER_REPLAYED_EVENT_MS = EVENT_REPLAY_WINDOW_AFTER_REPLAYED_EVENT_MS;

  /** Returns true for the empty event with which the server confirms an event subscription request. */
  function isEmptyEvent(event) {
    return compareUint64(event.id, 0) === 0 && !event.sender && compareUint64(event.timestamp, 0) === 0
      && !(event.data && event.data.length);
  }

  function areStringListsEqual(a, b) {
    a = a || [];
    b = b || [];
    if (a.length !== b.length)
      return false;
    for (var i = 0; i < a.length; i++)
      if (a[i] !== b[i])
        return false;
    return true;
  }

  function areEventDataEqual(a, b) {
    a = a || [];
    b = b || [];
    if (a.length !== b.length)
      return false;
    for (var i = 0; i < a.length; i++)
      if ((a[i].name || '') !== (b[i].name || '') || (a[i].value || '') !== (b[i].value || ''))
        return false;
    return true;
  }

  /** Returns true if the events are equal in every field. An absent field counts as its default, as in protobufjs. */
  function areEventsEqual(a, b) {
    return compareUint64(a.id, b.id) === 0 && (a.sender || '') === (b.sender || '')
      && (a.code || 0) === (b.code || 0) && (a.status || 0) === (b.status || 0)
      && compareUint64(a.timestamp, b.timestamp) === 0 && areEventDataEqual(a.data, b.data)
      && (a.ackHandlerNodeName || '') === (b.ackHandlerNodeName || '')
      && areStringListsEqual(a.ackHandlerParamDataNames, b.ackHandlerParamDataNames);
  }

  /** Returns a copy of the event that a listener changing the event it got does not change. */
  function copyEvent(event) {
    return {
      id: event.id,
      sender: event.sender,
      code: event.code,
      status: event.status,
      timestamp: event.timestamp,
      data: (event.data || []).map(function(d) { return { name: d.name, value: d.value }; }),
      ackHandlerNodeName: event.ackHandlerNodeName,
      ackHandlerParamDataNames: (event.ackHandlerParamDataNames || []).slice()
    };
  }

  /** Returns the local time in milliseconds, from a monotonic clock where there is one. */
  function localTimeMs() {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  }

  // Helper to remove first matching item from array (shared by AppNode and SystemNode)
  function removeFirst(array, predicate) {
    var idx = array.findIndex(predicate);
    if (idx >= 0) array.splice(idx, 1);
  }

  function AppNode(appConnection, nodeId) {
    var parent = undefined;
    var id = nodeId;
    var app = appConnection;
    var structureFetched = false;
    var childMap = new Map();
    var hiddenChildren = new Map(); // by name, the children the current user may not see but an earlier one could
    var isRereadForUser = false; // the structure was requested again as another user logged in
    var givenPromises = new Map();
    var childIterators = [];
    var valueSubscriptions = [];
    var structureSubscriptions = [];
    var eventSubscriptions = [];
    var lastValue;
    var lastInfo = null; //when we get this, if there are any child requests we need to fetch child fetch too
    var infoWarnedAbout = null; // the lastInfo for which a write to a read-only node was warned about
    var valid = true;
    var hasActiveValueSubscription = false; // track if we've sent a getter request to server
    var lastServerTimestamp = null; // for value dedup after reconnect
    var lastEventTimestamp = 0; // track last received event timestamp for reconnect resume
    var localTime = localTimeMs;
    /**
     * The events the node has had. In a replay window it decides for each listener without a historyChecker. It keeps
     * every event new to the node, whichever listeners get it, as a listener falls back to it when its history ends.
     */
    var nodeEventChecker = new EventDuplicateChecker();
    var eventReplayExpectedUntil = 0; // local time in ms, see expectEventReplay()
    var lastEventSubscriptionNumber = 0; // counts the event listeners added, a listener subscribing again included
    /*
     * The last event the server sent for the node's own subscription, which its inactivity resend repeats unchanged.
     * An event the server sent for another node subscription of the connection lists that node first and does not
     * change it, so it can be older than the last event the listeners got. A new event can then match its id and
     * timestamp after the application's event counter wrapped, but differs in another field.
     */
    var lastEventSentForNode = {};
    var self = this;

    this.path = function() {
      var path = "";
      if (parent && parent.id())
        path = parent.path();

      if (path.length)
        path = path + "." + lastInfo.name;
      else
        path = lastInfo.name;

      return path;
    };

    this.id = function() {
      return id;
    };

    this.name = function() {
      return lastInfo.name;
    };

    this.isStructureFetched = function() {
      return structureFetched;
    };

    this.isValid = function() {
      return valid;
    };

    this.invalidate = function() {
      valid = false;
      this.rejectPending();
    };

    this.revalidate = function() {
      valid = true;
    };

    /** Tells whether the structure of this node has been read, also while it is being read again. */
    this.wasStructureRead = function() {
      return structureFetched || childMap.size > 0 || hiddenChildren.size > 0;
    };

    /** Tells whether to read the structure in a new connection, where an earlier request gets no answer any more. */
    this.isStructureNeeded = function() {
      return this.wasStructureRead() || givenPromises.size > 0;
    };

    /** Reads the structure again as another user logged in: children missing from it are hidden, not removed. */
    this.rereadForUser = function() {
      isRereadForUser = true;
      this.async.fetch();
    };

    this.isRereadForUser = function() {
      return isRereadForUser;
    };

    /** Rejects the callers waiting for the structure of this node, with reason or else with their node. */
    this.rejectPending = function(reason) {
      givenPromises.forEach(function(promiseHandlers, apiNode) {
        promiseHandlers.forEach(function(promiseHandler) {
          try {
            clearTimeout(promiseHandler.timer);
            promiseHandler.reject(reason || apiNode);
          } catch (e) { /* ignore */ }
        });
      });
      givenPromises.clear();
    };

    this.hasSubscriptions = function() {
      return valueSubscriptions.length > 0 || eventSubscriptions.length > 0;
    };

    this.info = function() {
      return lastInfo;
    };

    this.lastValue = function() {
      return lastValue;
    };

    this.forEachChild = function(iteratorFunction) {
      if (structureFetched) {
        childMap.forEach(iteratorFunction);
      } else {
        childIterators.push(iteratorFunction);
        app.makeStructureRequest(id);
      }
    };

    // Internal: iterate children immediately without structureFetched check
    // Used during structure parsing to detect removed children
    this.forEachChildImmediate = function(iteratorFunction) {
      childMap.forEach(iteratorFunction);
    };

    this.update = function(nodeParent, protoInfo) {
      parent = nodeParent;
      lastInfo = protoInfo;
      id = protoInfo.nodeId;
      // Keep lastServerTimestamp across reconnect — filters the server's
      // cached last-known-value replay (which has the original timestamp).
      // The server replays events from lastEventTimestamp (inclusive): the
      // replay window lets only the events new to the node through.
      this.async._makeGetterRequest();
      for (var i = 0; i < eventSubscriptions.length; i++) {
        // Resume from last received event timestamp (not original startingFrom) to avoid duplicates
        var resumeFrom = lastEventTimestamp > 0 ? lastEventTimestamp : eventSubscriptions[i].startingFrom;
        sendEventSubscribeRequest(resumeFrom, eventSubscriptions[i].subscriptionNumber);
      }
    };

    this.add = function(node) {
      childMap.set(node.name(), node);
      for (var i = 0; i < structureSubscriptions.length; i++) {
        structureSubscriptions[i](node.name(), obj.structure.ADD);
      }
    };

    this.remove = function(node) {
      for (var i = 0; i < structureSubscriptions.length; i++) {
        structureSubscriptions[i](node.name(), obj.structure.REMOVE);
      }
      node.invalidate();
      childMap.delete(node.name());
    };

    /** Removes the child, but keeps it with its subscriptions for a user who may see it: see takeHidden(). */
    this.hide = function(node) {
      this.remove(node);
      hiddenChildren.set(node.name(), node);
    };

    /** Returns the hidden child of that name, if any, for adding it again. */
    this.takeHidden = function(name) {
      var node = hiddenChildren.get(name);
      hiddenChildren.delete(name);
      return node;
    };

    this.child = function(name) {
      return childMap.get(name);
    };

    this.done = function() {
      structureFetched = true;
      isRereadForUser = false;
      valid = true; // Re-validate node when structure is successfully fetched
      givenPromises.forEach(function (promiseHandlers, apiNode) {
        promiseHandlers.forEach(function(promiseHandler) {
          if (apiNode.isValid()) {
            promiseHandler.resolve(apiNode);
          } else {
            promiseHandler.reject(apiNode);
          }
        });
      });
      givenPromises.clear();

      for (var i = 0; i < childIterators.length; i++) {
        childMap.forEach(childIterators[i]);
      }
      childIterators.length = 0;
    };

    this.receiveValue = function (nodeValue, nodeTimestamp) {
      // Skip values with older timestamps (filters reconnect replay where
      // the server resends the last known value with its original timestamp).
      if (nodeTimestamp !== undefined) {
        var ts = Number(nodeTimestamp);
        if (ts > 0) {
          if (lastServerTimestamp !== null && ts < lastServerTimestamp)
            return;
          lastServerTimestamp = ts;
        }
      }
      lastValue = nodeValue;
      for (var i = 0; i < valueSubscriptions.length; i++) {
        valueSubscriptions[i][0](nodeValue, nodeTimestamp);
      }
    };

    /**
     * Passes the event on to the event listeners. isSentForNode is true when the server sent it for the node's own
     * subscription, rather than for another node subscription of the connection.
     *
     * The server sends each event once, the events of a sender in the order its application reported them, and
     * repeats the last event it sent for the node's subscription when that has been quiet for the inactivity resend
     * interval. So every event but such a repeat goes to every listener.
     *
     * An event subscription request with a starting time makes the server send its history, to every listener of the
     * node. While that replay may arrive and can repeat an event to a listener, a listener that asked for history, and
     * whose request the server has not confirmed before, gets each event that is new to it. The other listeners get
     * each event that is new to the node: see EventDuplicateChecker.prototype.place(). Each listener is decided by one
     * checker only.
     *
     * A replay that arrives after its window goes to every listener as live events do. If another request has opened
     * a new window by then, a listener whose history has ended gets only the events that are new to the node.
     */
    this.receiveEvent = function (event, isSentForNode) {
      var isResent = areEventsEqual(event, lastEventSentForNode); // the server resends it to a quiet subscription
      var sentForNode = isSentForNode && !isResent ? copyEvent(event) : null; // before a listener can change it
      if (!isEmptyEvent(event)) {
        var ts = event.timestamp !== undefined ? Number(event.timestamp) : undefined;
        if (ts !== undefined && ts > lastEventTimestamp) lastEventTimestamp = ts;
        var now = localTime();
        if (isEventReplayExpected(now))
          receiveEventInReplay(event, now, isResent);
        else {
          endHistoryOfConfirmedListeners(); // frees their sender entries before the next window would
          if (!isResent) {
            nodeEventChecker.notified(event);
            forEachEventSubscription(function(sub) {
              if (sub.historyChecker)
                sub.historyChecker.notified(event);
              sub.callback(event);
            });
          }
        }
      }
      if (sentForNode)
        lastEventSentForNode = sentForNode;
    };

    /**
     * Passes on an event of a replay window. The node's checker takes each event new to the node, and an event behind
     * the node's last one from its sender is replayed and keeps the window open. Then each listener gets the event if
     * it is new to that listener: by its historyChecker while it has one, otherwise by the node's checker.
     *
     * An event that isResent, as the server's inactivity resend repeats the last event it sent, is not new to the
     * node: the node has had it, and after nearly a cycle of the event counter its number can look new.
     */
    function receiveEventInReplay(event, now, isResent) {
      var Place = EventDuplicateChecker.Place;
      var placeForNode = nodeEventChecker.place(event);
      var isNewToNode = !isResent && placeForNode === Place.New;
      if (isNewToNode)
        nodeEventChecker.notified(event);
      else if (!isResent && placeForNode === Place.Behind)
        eventReplayExpectedUntil = Math.max(eventReplayExpectedUntil, now + EVENT_REPLAY_WINDOW_AFTER_REPLAYED_EVENT_MS);

      forEachEventSubscription(function(sub) {
        var history = sub.historyChecker;
        var isNewToListener = history
          ? compareUint64(event.timestamp, sub.startingFrom) >= 0 && history.place(event) === Place.New
          : isNewToNode;
        if (!isNewToListener)
          return;
        if (history)
          history.notified(event);
        sub.callback(event);
      });
    }

    /**
     * Calls visit for each event subscription, skipping one that a listener removed during the iteration and not
     * reaching one that a listener added.
     */
    function forEachEventSubscription(visit) {
      var subscriptions = eventSubscriptions.slice();
      for (var i = 0; i < subscriptions.length; i++)
        if (eventSubscriptions.indexOf(subscriptions[i]) !== -1)
          visit(subscriptions[i]);
    }

    function isEventReplayExpected(now) {
      return now < eventReplayExpectedUntil;
    }

    function endHistoryOfConfirmedListeners() {
      for (var i = 0; i < eventSubscriptions.length; i++)
        if (eventSubscriptions[i].historyChecker && eventSubscriptions[i].isRequestConfirmed)
          eventSubscriptions[i].historyChecker = null;
    }

    /**
     * Opens the event replay window, when an event subscription request with a starting time is sent. This client
     * sends no request ids, so the server confirms no request, and the request counts as confirmed when sent. The
     * server then sends its history to every listener of the node. The history can repeat an event that a listener
     * got live, even for the first listener: an event that comes while the server collects the history can be sent
     * both in the history and live. A new window first ends the history of the listeners whose request the server
     * confirmed, as a quiet node may have received no event since the last window closed.
     */
    this.expectEventReplay = function() {
      var now = localTime();
      if (!isEventReplayExpected(now))
        endHistoryOfConfirmedListeners();
      eventReplayExpectedUntil = Math.max(eventReplayExpectedUntil, now + EVENT_REPLAY_WINDOW_MS);
    };

    /**
     * Lets the listener of subscription number subscriptionNumber know that the server confirmed the event
     * subscription request made for it, after expectEventReplay() opened the window. That listener stops receiving
     * history when the window closes, or at its first event when no window is open. Until then, the events it gets
     * outside the window are new to it in a later replay.
     */
    this.confirmEventReplay = function(subscriptionNumber) {
      for (var i = 0; i < eventSubscriptions.length; i++)
        if (eventSubscriptions[i].subscriptionNumber === subscriptionNumber)
          eventSubscriptions[i].isRequestConfirmed = true;
    };

    /** Counts the event listeners added to the node, a listener subscribing again included. */
    this.lastEventSubscriptionNumber = function() {
      return lastEventSubscriptionNumber;
    };

    /** Makes the node read the local time, in milliseconds, from localTimeFunction, such as a test clock. */
    this.setLocalTimeFunction = function(localTimeFunction) {
      localTime = localTimeFunction;
    };

    /**
     * Adds the event listener, or updates it if it subscribes again. A listener that asks for history, with a
     * startingFrom time, gets it from the replay once: see receiveEvent(). Its request opens the event replay window
     * when it is sent.
     */
    this.addEventListener = function(eventConsumer, startingFrom) {
      var hasHistory = startingFrom !== undefined && startingFrom !== null;
      var subscription = {
        callback: eventConsumer,
        startingFrom: hasHistory ? startingFrom : undefined,
        subscriptionNumber: ++lastEventSubscriptionNumber,
        isRequestConfirmed: false, // the server confirmed the event subscription request made for this subscription
        // the events this listener has had, while it receives history: until the window after the confirmation
        // closes; while the listener has it, it decides in a replay window instead of the node's checker
        historyChecker: hasHistory ? new EventDuplicateChecker() : null
      };
      var existing = eventSubscriptions.find(function(s) { return s.callback === eventConsumer; });
      if (existing)
        Object.assign(existing, subscription); // in place, as a listener can subscribe again while events are passed on
      else
        eventSubscriptions.push(subscription);
    };

    /**
     * Sends an event subscription request made for subscription number subscriptionNumber, with a startingFrom time
     * if it asks for history. This client sends no request ids, so the server confirms no request, and the request
     * counts as confirmed when sent.
     */
    function sendEventSubscribeRequest(startingFrom, subscriptionNumber) {
      if (startingFrom !== undefined && startingFrom !== null)
        self.expectEventReplay();
      app.makeEventRequest(id, startingFrom, false);
      self.confirmEventReplay(subscriptionNumber);
    }

    this.async = {};

    this.async.onDone = function(resolve, reject, apiNode) {
      if (!structureFetched) {
        // Support multiple callbacks per node (e.g., registerConnection + connectViaProxy)
        if (!givenPromises.has(apiNode)) {
          givenPromises.set(apiNode, []);
        }
        var settled = false;
        var entry = {
          resolve: function(v) { if (!settled) { settled = true; clearTimeout(entry.timer); resolve(v); } },
          reject: function(v) { if (!settled) { settled = true; clearTimeout(entry.timer); reject(v); } },
          timer: setTimeout(function onTimeout() {
            var timeLeftMs = app.structureTimeLeftMs();
            if (!settled && timeLeftMs > 0)
              entry.timer = setTimeout(onTimeout, timeLeftMs);
            else if (!settled) {
              settled = true;
              // Remove from givenPromises to prevent double-fire
              var arr = givenPromises.get(apiNode);
              var idx = arr.indexOf(entry);
              if (idx >= 0) arr.splice(idx, 1);
              if (arr.length === 0) givenPromises.delete(apiNode);
              reject(new Error("Structure request timed out after " + STRUCTURE_REQUEST_TIMEOUT_MS + "ms"));
            }
          }, STRUCTURE_REQUEST_TIMEOUT_MS)
        };
        givenPromises.get(apiNode).push(entry);
      } else {
        if (apiNode.isValid()) {
          resolve(apiNode);
        } else {
          reject(apiNode);
        }
      }
    };

    this.async.subscribeToStructure = function(structureConsumer) {
      structureSubscriptions.push(structureConsumer);
    };

    this.async.unsubscribeFromStructure = function(structureConsumer) {
      removeFirst(structureSubscriptions, function(s) { return s === structureConsumer; });
    };

    this.async.fetch = function() {
      structureFetched = false;
      app.makeStructureRequest(id);
    };

    this.async.subscribeToValues = function(valueConsumer, fs, sampleRate) {
      valueSubscriptions.push([valueConsumer, fs, sampleRate]);
      this._makeGetterRequest();
    };

    this.async.unsubscribeFromValues = function(valueConsumer) {
      removeFirst(valueSubscriptions, function(s) { return s[0] === valueConsumer; });
      this._makeGetterRequest();
    };

    this.async.subscribeToEvents = function(eventConsumer, startingFrom) {
      self.addEventListener(eventConsumer, startingFrom);
      sendEventSubscribeRequest(startingFrom, lastEventSubscriptionNumber);
    };

    this.async.unsubscribeFromEvents = function(eventConsumer) {
      removeFirst(eventSubscriptions, function(s) { return s.callback === eventConsumer; });
      if (eventSubscriptions.length === 0)
        app.makeEventRequest(id, 0, true);
    };

    this.async.addChild = function(name, modelName) {
      app.makeChildAddRequest(id, name, modelName);
    };

    this.async.removeChild = function(name) {
      app.makeChildRemoveRequest(id, name);
    };

    /**
     * Sends the value and returns whether the user can write it now: not when the node is read-only or the server
     * waits for a new login. The value is sent even then, as the server decides and can have changed its mind since,
     * but it is not taken as the last value. Without a connection, or before its login, it is not sent.
     */
    this.async.sendValue = function(value, timestamp) {
      var isReadOnly = !!(lastInfo.flags & proto.InfoFlags.eValueIsReadOnly);
      var isSent = app.makeSetterRequest(id, lastInfo.valueType, value, timestamp);
      var isWritable = isSent && !isReadOnly && !app.isLoginPending();
      if (isWritable)
        lastValue = value;
      else if (isReadOnly && infoWarnedAbout !== lastInfo) {
        infoWarnedAbout = lastInfo;
        console.warn(self.path() + " is read-only for this user, so the server ignores values written to it.");
      }
      //when offline must queue or update pending set request and call set callbacks ...???
      return isWritable;
    };

    this.async._makeGetterRequest = function() {
      if (valueSubscriptions.length > 0) {
        var maxFs = Math.max.apply(Math, valueSubscriptions.map(v => v[1]));
        var maxSampleRate = Math.max.apply(Math, valueSubscriptions.map(v => v[2]));
        //by studio api protocol 0 is the highest sample rate (all samples), so override maxSampleRate if 0 is found
        const zeroRate = valueSubscriptions.find(e => e[2] === 0);
        maxSampleRate = zeroRate ? zeroRate[2] : maxSampleRate;
        app.makeGetterRequest(id, maxFs, maxSampleRate, false);
        hasActiveValueSubscription = true;
      } else if (hasActiveValueSubscription) {
        // Only send stop request if we previously subscribed
        app.makeGetterRequest(id, 1, 0, true);
        hasActiveValueSubscription = false;
      }
    }
  }

	  obj.SystemNode = function(studioURL, notificationListener, onStructureChange) {
	    var appConnections = [];
	    var pendingConnects = [];
	    var connected = false;
	    var connecting = false;
	    var connectGeneration = 0;
	    var isClosed = false;
	    var structureSubscriptions = [];
	    var announcedApps = new Set();
	    var everSeenApps = new Set();
	    var pendingFindWaiters = []; // for find() waiting on late apps
	    var pendingFetches = [];
    var loginErrors = new Map(); // by app name, {address, error} of the apps this page can not log in to
    var primaryLoginError = null; // set when this page can not log in to the primary connection any more
	    var connectionLocalApps = new Map(); // Maps AppConnection → local app name
	    var this_ = this;

    function isApplicationNode(node) {
      var info = node.info();
      return info && info.isLocal && info.nodeType === proto.CDPNodeType.CDP_APPLICATION;
    }

    function appAddress(info) {
      return info.serverAddr + ':' + info.serverPort;
    }

    function notifyStructure(name, change) {
      // Notify internal cache invalidation callback (constructor param)
      if (onStructureChange) {
        try {
          onStructureChange(name);
        } catch (e) {
          console.error("onStructureChange callback threw:", e);
        }
      }
      // Notify user structure subscriptions
      structureSubscriptions.forEach(function (cb) {
        try {
          cb(name, change);
        } catch (e) {
          console.error("Structure subscription callback threw:", e);
        }
      });
    }

    // Wake up find() callers waiting for a specific app to appear
    function notifyFindWaiters(appName) {
      pendingFindWaiters = pendingFindWaiters.filter(function(waiter) {
        if (waiter.appName === appName) {
          waiter.resolve();
          return false; // remove from list
        }
        return true;
      });
    }

    // Check if an app is currently connected and announced
    this.isAppAvailable = function(appName) {
      return announcedApps.has(appName);
    };

    // Check if an app was ever seen (used to distinguish "not yet discovered" from "disconnected")
    this.wasAppSeen = function(appName) {
      return everSeenApps.has(appName);
    };

    // Returns the Error telling why this page can not log in to the app, if so
    this.loginError = function(appName) {
      var entry = loginErrors.get(appName);
      return primaryLoginError || (entry && entry.error);
    };

    function isLoginImpossibleAt(address) {
      return Array.from(loginErrors.values()).some(function(entry) { return entry.address === address; });
    }

    function rejectFindWaiters(error, isRejected) {
      var rejected = pendingFindWaiters.filter(isRejected);
      pendingFindWaiters = pendingFindWaiters.filter(function(waiter) { return !isRejected(waiter); });
      rejected.forEach(function(waiter) { waiter.reject(error); });
    }

    function onPrimaryLoginImpossible(error) {
      if (!connected)
        return; // onConnect() rejects its callers, and a later call tries again
      primaryLoginError = error;
      rejectFindWaiters(error, function() { return true; });
    }

    function onSiblingLoginImpossible(address, error) {
      appConnections[0].root().forEachChildImmediate(function(app) {
        if (!app.info().isLocal && appAddress(app.info()) === address)
          loginErrors.set(app.name(), {address: address, error: error});
      });
      rejectFindWaiters(error, function(waiter) { return loginErrors.has(waiter.appName); });
    }

    // Forgets the login errors of siblings that went away, as they can come back without requiring a login
    function forgetLoginErrorsOfStoppedSiblings(primaryConnection) {
      loginErrors.forEach(function(entry, appName) {
        var parts = entry.address.split(':');
        if (!primaryConnection.isProxyAvailable(parts[0], parts[1]))
          loginErrors.delete(appName);
      });
    }

    // Check if client is in direct mode (no proxy protocol)
    this.isDirectMode = function() {
      return appConnections.length > 0 && !appConnections[0].supportsProxyProtocol();
    };

    // Request a structure refresh from the primary connection (direct mode only).
    // In proxy mode, discovery is push-based via ServicesNotification so this is a no-op.
    function requestStructureRefresh() {
      if (appConnections[0] && !appConnections[0].supportsProxyProtocol()) {
        appConnections[0].makeStructureRequest(0);
      }
    }

    // Register a waiter for a specific app name, with timeout
    this.waitForApp = function(appName, timeoutMs) {
      // Check if already available
      if (announcedApps.has(appName)) {
        return Promise.resolve();
      }
      if (this.loginError(appName)) {
        return Promise.reject(this.loginError(appName));
      }

      // In direct mode, ask the server now to trigger immediate discovery.
      // After this, the server will push eStructureChangeResponse (id 0)
      // when siblings start/stop.
      requestStructureRefresh();

      return new Promise(function(resolve, reject) {
        var waiter = { appName: appName };
        var timer = timeoutMs > 0 ? setTimeout(function() {
          pendingFindWaiters = pendingFindWaiters.filter(function(w) { return w !== waiter; });
          reject(new Error(appName + " not found within " + timeoutMs + "ms"));
        }, timeoutMs) : null;
        waiter.resolve = function() { clearTimeout(timer); resolve(); };
        waiter.reject = function(err) { clearTimeout(timer); reject(err); };
        pendingFindWaiters.push(waiter);
      });
    };

    // Announce an app as ADD (first time) or RECONNECT (seen before).
    // No-op if already announced or not a valid application node.
    function announceApp(appName, node) {
      if (announcedApps.has(appName)) return;
      if (!everSeenApps.has(appName) && (!node || !isApplicationNode(node))) return;
      var change = everSeenApps.has(appName) ? obj.structure.RECONNECT : obj.structure.ADD;
      announcedApps.add(appName);
      everSeenApps.add(appName);
      notifyStructure(appName, change);
      notifyFindWaiters(appName);
    }

    function unannounceApp(appName) {
      if (!announcedApps.has(appName)) return;
      announcedApps.delete(appName);
      notifyStructure(appName, obj.structure.DISCONNECT);
    }

    function notifyApplications(connection) {
      connection.root().forEachChild(function (node) {
        announceApp(node.name(), node);
      });
    }

    function registerConnection(connection, resolve, reject) {
      var sys = connection.root();
      sys.async.onDone(function (system) {
        notifyApplications(connection);

        var primaryConn = appConnections[0];
        var isProxyMode = primaryConn && primaryConn.supportsProxyProtocol();

        // Track which app this connection owns (needed for DISCONNECT on connection loss)
        system.forEachChild(function(app) {
          if (isApplicationNode(app)) {
            connectionLocalApps.set(connection, app.name());
          }
        });

        if (isProxyMode) {
          // Proxy mode: handle server-side child REMOVE here. ADD/RECONNECT is deferred to
          // notifyApplications() after the proxy tunnel connects (via
          // tryConnectPendingSiblings → connectViaProxy), ensuring the sibling
          // is actually reachable before announcing it.
          //
          // Every connection lists all applications of the system, so a tunnel's structure
          // also holds the page's own application and the other siblings. A tunnel's REMOVE
          // only says that its sibling lost its own link to that application. Only the
          // primary connection (the proxy, which speaks for the system) and the connection
          // that owns an application decide that it is gone.
          system.async.subscribeToStructure(function(appName, change) {
            if (change === obj.structure.REMOVE
                && (connection === appConnections[0] || connectionLocalApps.get(connection) === appName)) {
              unannounceApp(appName);
            }
          });
        }

        resolve(system);
      }, reject, sys);
    }

    this.onAppConnect = function(url, notificationListener, autoConnect) {
      return new Promise(function (resolve, reject) {
        var appConnection = new obj.AppConnection(url, notificationListener, autoConnect);
        appConnections.push(appConnection);
        appConnection.onLoginImpossible = function(error) {
          if (appConnection === appConnections[0])
            onPrimaryLoginImpossible(error);
          else
            onSiblingLoginImpossible(url, error);
        };

        // Direct mode lifecycle: connection close → DISCONNECT, reconnect → RECONNECT
        appConnection.onDisconnected = function() {
          var localApp = connectionLocalApps.get(appConnection);
          if (localApp) unannounceApp(localApp);
        };
        appConnection.onReconnected = function() {
          if (!connectionLocalApps.has(appConnection)) {
            // Initial registration may have timed out — populate now
            appConnection.root().forEachChild(function(app) {
              if (isApplicationNode(app)) {
                connectionLocalApps.set(appConnection, app.name());
              }
            });
          }
          notifyApplications(appConnection);
        };

        appConnection.onServiceConnectionEstablished = function(serviceConnection, instanceKey) {
          serviceConnection.instanceKey = instanceKey;
          serviceConnection.onLoginImpossible = function(error) {
            onSiblingLoginImpossible(serviceConnection.siblingKey, error);
          };
          appConnections.push(serviceConnection);
          registerConnection(serviceConnection, function(){}, function(){});
        };
        appConnection.onServiceConnectionRemoved = function(instanceKey, closedByUser) {
          var removed = appConnections.filter(function(con) { return con.instanceKey === instanceKey; });
          removed.forEach(function(con) {
            if (con.siblingKey) {
              connectedSiblings.delete(con.siblingKey);
            }
            con.root().forEachChild(function(node) {
              if (isApplicationNode(node)) {
                unannounceApp(node.name());
              }
            });
            if (closedByUser) {
              con.invalidateAllNodes();
              appConnections = appConnections.filter(function(c) { return c.instanceKey !== instanceKey; });
            }
            // Unintentional disconnect — keep AppConnection alive for reconnection
            else if (con._endLogin())
              setTimeout(function() {
                if (!isClosed)
                  tryConnectPendingSiblings(appConnection);
              }, INITIAL_RECONNECT_DELAY_MS);
          });
        };
        registerConnection(appConnection, resolve, function(err) {
          if (appConnection.isLoginImpossible())
            appConnections = appConnections.filter(function(con) { return con !== appConnection; });
          reject(err);
        });
      });
    };

    var knownSiblings = new Set();
    var connectedSiblings = new Set();

    function tryConnectPendingSiblings(primaryConnection) {
      knownSiblings.forEach(function(key) {
        if (connectedSiblings.has(key) || isLoginImpossibleAt(key)) {
          return;
        }
        var parts = key.split(':');
        var addr = parts[0], port = parts[1];
        if (primaryConnection.isProxyAvailable(addr, port)) {
          connectedSiblings.add(key);
          // Check for existing disconnected AppConnection to reconnect
          var existing = appConnections.find(function(con) { return con.siblingKey === key; });
          primaryConnection.connectViaProxy(addr, port, existing).then(function(connection) {
            // Re-announce apps after reconnection (or initial connection via proxy)
            notifyApplications(connection);
          }).catch(function(err) {
            console.error("Failed to connect via proxy to " + key + ":", err);
            connectedSiblings.delete(key);
          });
        }
      });
    }

	    this.onConnect = function(resolve, reject, autoConnect) {
	      if (isClosed) {
	        reject(new Error("Client has been closed"));
	        return;
	      }
      if (primaryLoginError) {
        reject(primaryLoginError);
        return;
      }
	      if (connected) {
	        resolve(this_);
	        return;
	      }

      if (connecting) {
        pendingConnects.push({resolve: resolve, reject: reject});
        return;
      }

	      connecting = true;
	      var generation = ++connectGeneration;
	      pendingConnects.push({resolve: resolve, reject: reject});

	      this.onAppConnect(studioURL, notificationListener, autoConnect).then(function(system){
	        if (generation !== connectGeneration) {
	          return;
	        }
	        var promises = [];
	        var primaryConnection = appConnections[0];

        if (!primaryConnection || !primaryConnection.supportsProxyProtocol()) {
          system.forEachChild(function (app) {
            if (!app.info().isLocal)
            {
              var appUrl = appAddress(app.info());
              promises.push(this_.onAppConnect(appUrl, notificationListener, autoConnect));
            }
          });
          // Watch primary connection's structure for new siblings (direct mode)
          system.async.subscribeToStructure(function(appName, change) {
            if (change === obj.structure.ADD) {
              var app = system.child(appName);
              if (app && app.info() && !app.info().isLocal) {
                // New sibling discovered — check we don't already have a connection
                var alreadyConnected = Array.from(connectionLocalApps.values()).indexOf(appName) >= 0;
                if (!alreadyConnected) {
                  var appUrl = appAddress(app.info());
                  this_.onAppConnect(appUrl, notificationListener, autoConnect).catch(function(err) {
                    console.error("Failed to connect to sibling " + appName + ":", err);
                  });
                }
              }
            }
          });
          // Direct mode discovery: waitForApp() and subscribeToStructure()
          // trigger structure refreshes on demand.
        } else {
          system.forEachChild(function (app) {
            if (!app.info().isLocal) {
              knownSiblings.add(appAddress(app.info()));
            }
          });

          // Separate from registerConnection's structure subscription (which handles
          // user-facing app lifecycle via announceApp/unannounceApp). This one manages
          // proxy connection establishment when new siblings appear.
          system.async.subscribeToStructure(function(appName, change) {
            if (change === obj.structure.ADD) {
              var app = system.child(appName);
              var appInfo = app && app.info();
              if (app && appInfo) {
                if (!appInfo.isLocal) {
                  // Remote sibling - track for proxy connection
                  knownSiblings.add(appAddress(appInfo));
                  tryConnectPendingSiblings(primaryConnection);
                } else {
                  // Local sibling came back - re-fetch and resubscribe through primary connection
                  primaryConnection.resubscribe(app);
                }
              }
            }
          });

          primaryConnection.onServicesUpdated = function() {
            forgetLoginErrorsOfStoppedSiblings(primaryConnection);
            // Repopulate knownSiblings from current structure (handles reconnect case)
            system.forEachChild(function (app) {
              var appInfo = app.info();
              if (appInfo && !appInfo.isLocal) {
                knownSiblings.add(appAddress(appInfo));
              }
            });
            tryConnectPendingSiblings(primaryConnection);
          };

          tryConnectPendingSiblings(primaryConnection);
        }

	        Promise.all(promises).then(function() {
	          if (generation !== connectGeneration) {
	            return;
	          }
	          pendingConnects.forEach(function(con) {
	            con.resolve(this_);
	          });
	          pendingConnects = [];
	          connecting = false;
	          connected = true;
	        }).catch(function(err) {
	          if (generation !== connectGeneration) {
	            return;
	          }
	          console.error("Some sibling connections failed:", err);
	          pendingConnects.forEach(function(con) {
	            con.resolve(this_);
	          });
	          pendingConnects = [];
	          connecting = false;
	          connected = true;
	        });
	      }, function(err) {
	        if (generation !== connectGeneration) {
	          return;
	        }
	        // Reject all pending connect callers, not just the first one
	        pendingConnects.forEach(function(con) {
	          con.reject(err);
	        });
	        pendingConnects = [];
	        connecting = false;
	      });
	    }

    this.applicationNodes = function() {
      var nodesByName = new Map();
      appConnections.forEach(function(con) {
        // also while the structure is being read again, as the applications known so far are still there
        con.root().forEachChildImmediate(function(app) {
          if (isApplicationNode(app)) {
            var existing = nodesByName.get(app.name());
            // Prefer valid nodes over invalid ones
            if (!existing || (!existing.isValid() && app.isValid())) {
              nodesByName.set(app.name(), app);
            }
          }
        });
      });
      return Array.from(nodesByName.values());
    }

    this.isValid = function() {
      return true;
    }

    this.name = function() {
      if (appConnections.length === 0) return undefined;
      return appConnections[0].root().name();
    };

    this.info = function() {
      if (appConnections.length === 0) return undefined;
      return appConnections[0].root().info();
    };

    this.lastValue = function() {
      if (appConnections.length === 0) return undefined;
      return appConnections[0].root().lastValue();
    };

    this.child = function(name) {
      return this.applicationNodes().find(function (app) {
        return app.name() === name;
      });
    }

    this.isStructureFetched = function() {
      return true;
    }

    this.forEachChild = function(iteratorFunction) {
      this.applicationNodes().forEach(function (app) {
        iteratorFunction(app);
      });
    };

    this.async = {};

    this.async.fetch = function() {
      this_.applicationNodes().forEach(function (app) {
        pendingFetches.push(app);
        app.fetch();
      });
    };

    this.async.onDone = function(resolve, reject, apiNode) {
      const index = pendingFetches.indexOf(apiNode);
      if (index > -1) {
        pendingFetches[index].onDone(resolve, reject, apiNode);
        pendingFetches.splice(index, 1);
      }
    };

    this.async.subscribeToValues = function(valueConsumer, fs=5, sampleRate=0) {

    };

    this.async.subscribeToChildValues = function(name, valueConsumer, fs=5, sampleRate=0) {

    };

    this.async.unsubscribeFromValues = function(valueConsumer) {

    };

    this.async.unsubscribeFromChildValues = function(name, valueConsumer) {

    };

    this.async.subscribeToStructure = function(structureConsumer) {
      // Only fire callbacks for NEW nodes, not existing ones.
      // Use forEachChild() to iterate existing children.
      structureSubscriptions.push(structureConsumer);
      // Trigger an initial structure refresh to discover current state.
      // After this, the server pushes eStructureChangeResponse (id 0)
      // when siblings start/stop.
      requestStructureRefresh();
    };

    this.async.unsubscribeFromStructure = function(structureConsumer) {
      removeFirst(structureSubscriptions, function(s) { return s === structureConsumer; });
    };

    this.async.subscribeToEvents = function(eventConsumer, startingFrom) {
      this_.applicationNodes().forEach(function (app) {
        app.async.subscribeToEvents(eventConsumer, startingFrom);
      });
    };

    this.async.unsubscribeFromEvents = function(eventConsumer) {
      this_.applicationNodes().forEach(function (app) {
        app.async.unsubscribeFromEvents(eventConsumer);
      });
    };


    this.async.addChild = function(name, modelName) {

    };

    this.async.removeChild = function(name) {

    };

    this.async.setValue = function(value, timestamp) {

    };

    this._getAppConnections = function() {
      return appConnections;
    };

    /**
     * Close all connections managed by this system node.
     */
	    this.close = function() {
	      isClosed = true;
	      connectGeneration++;
	      var err = new Error('Connection closed');
	      pendingConnects.forEach(function(con) {
	        try {
	          con.reject(err);
	        } catch (e) { /* ignore */ }
	      });
	      pendingConnects = [];
	      pendingFetches = [];
	      connected = false;
	      connecting = false;
	      appConnections.forEach(function(con) {
	        try {
	          con.invalidateAllNodes();
	        } catch (e) { /* ignore */ }
	      });
	      appConnections.forEach(function(con) {
	        con.close();
	      });
	      appConnections = [];
	      knownSiblings.clear();
	      connectedSiblings.clear();
	      announcedApps.clear();
	      everSeenApps.clear();
	      connectionLocalApps.clear();
      loginErrors.clear();
	      // Reject all pending find waiters
	      pendingFindWaiters.forEach(function(waiter) {
	        waiter.reject(new Error("Client closed"));
	      });
	      pendingFindWaiters = [];
	      structureSubscriptions = [];
	    };

  };

  // Transport abstraction for WebSocket and ServiceMessage multiplexing
  function Transport() {
    this.onopen = null;
    this.onmessage = null;
    this.onclose = null;
    this.onerror = null;
  }
  Transport.prototype.send = function(bytes) { throw new Error("send not implemented"); };
  Transport.prototype.close = function() { throw new Error("close not implemented"); };

  function WebSocketTransport(url, binaryType) {
    Transport.call(this);
    this.reconnect(url, binaryType);
  }
  WebSocketTransport.prototype = Object.create(Transport.prototype);
  WebSocketTransport.prototype.send = function(bytes) { this.ws.send(bytes); };
  WebSocketTransport.prototype.close = function() { this.ws.close(); };
  WebSocketTransport.prototype.readyState = function() { return this.ws.readyState; };
  WebSocketTransport.prototype.reconnect = function(url, binaryType) {
    var self = this;
    if (this.ws) {
      this.ws.onclose = null;  // Prevent triggering close handler
      this.ws.close();
    }
    this.ws = new WebSocket(url);
    this.ws.binaryType = binaryType;
    this.ws.onopen = function(e) { self.onopen && self.onopen(e); };
    this.ws.onmessage = function(e) { self.onmessage && self.onmessage(e); };
    this.ws.onclose = function(e) { self.onclose && self.onclose(e); };
    this.ws.onerror = function(e) { self.onerror && self.onerror(e); };
  };

  obj.AppConnection = function(urlOrTransport, notificationListener, autoConnect) {
    var appConnection = this;
    var appUrl;
    var socketTransport;
    var isPrimaryConnection;

    if (typeof urlOrTransport === 'string') {
      appUrl = composeUrl(urlOrTransport);
      socketTransport = new WebSocketTransport(appUrl, proto.BINARY_TYPE);
      isPrimaryConnection = true;
    } else {
      socketTransport = urlOrTransport;
      isPrimaryConnection = false;
    }

    var handler;
    var requests = [];
    var nodeMap = new Map();
    var systemNode = new AppNode(appConnection, proto.SYSTEM_NODE_ID);
    var onClosed;
    var onMessage;
    var onError;
    var onOpen;
    var reauthRequestPending = false;
    var availableServices = new Map();
    var serviceConnections = new Map();
    var serviceInstances = new Map();
    var instanceCounters = new Map();
    var servicesTimeoutId = null;
    var reconnectTimeoutId = null;
    var currentMetadata = null;
    var loginError = null; // set when this page can not log in to the server
    var closedIntentionally = false;  // Set by close() to prevent reconnection
    var hasNotifiedDisconnect = false; // Guard for onDisconnected lifecycle callback
    var hasConnectedBefore = false; // Distinguishes initial connect from reconnect
    var isReconnected = false;
    var wasReady = false; // whether the server has let the client in, now or in an earlier connection
    var unansweredQuestions = new Map(); // promises of the listener by its function names, for all reconnects
    var lastUserAnswerTime = 0;
    const SERVICES_TIMEOUT_MS = (INACTIVITY_RESEND_INTERVAL_S + 30) * 1000;
    var reconnectDelayMs = INITIAL_RECONNECT_DELAY_MS;
    var lastServerMessageTime = 0; // for stall detection
    var stallCheckIntervalId = null;
    const STALL_CHECK_INTERVAL_MS = 15000;
    const STALL_TIMEOUT_MS = (typeof process !== 'undefined' && process.env && Number(process.env.CDP_STALL_TIMEOUT_MS))
        || (INACTIVITY_RESEND_INTERVAL_S + 30) * 1000; // must exceed inactivityResendInterval
    nodeMap.set(systemNode.id(), systemNode);
    createHandler();

    function createHandler() {
      var newHandler = new proto.Handler({
        send: function(message) {
          if (handler === newHandler && socketTransport) // else the user has answered for an earlier connection
            socketTransport.send(message);
        }
      }, createUserListener());
      handler = newHandler;
      handler.onContainer = handleIncomingContainer;
      handler.onReady = onReady;
      handler.onLoginImpossible = function(error) {
        console.error(error.message);
        loginError = error;
        systemNode.rejectPending(error);
        appConnection.close(); // connecting again would fail the same way
        if (appConnection.onLoginImpossible)
          appConnection.onLoginImpossible(error);
      };
    }

    // Asks the user again only after an answer. The server ends a login that takes long, and the page connects again.
    function createUserListener() {
      var listener = {};
      ['applicationAcceptanceRequested', 'credentialsRequested'].forEach(function(name) {
        if (!notificationListener || !notificationListener[name])
          return;
        listener[name] = function(request) {
          if (!unansweredQuestions.has(name))
            unansweredQuestions.set(name, Promise.resolve(notificationListener[name](request)).finally(function() {
              unansweredQuestions.delete(name);
              lastUserAnswerTime = lastServerMessageTime = Date.now();
            }));
          return unansweredQuestions.get(name);
        };
      });
      return listener;
    }

    // Fetches everything again after a reconnect. The server takes any message before the login for a failed login.
    function onReady() {
      wasReady = true;
      flushRequests();
      appConnection.resubscribe(systemNode);
      // Notify lifecycle callback after structure refetch completes (not on initial connect)
      if (isReconnected && appConnection.onReconnected) {
        systemNode.async.onDone(function() {
          appConnection.onReconnected();
        }, function(err) {
          console.error("Structure refetch failed on reconnect:", err);
        }, systemNode);
      }
    }

    function isWaitingForUser() {
      return !!socketTransport && unansweredQuestions.size > 0;
    }

    /** Returns how much longer to wait for a structure response that is late, as the user can take any time to log in. */
    this.structureTimeLeftMs = function() {
      return isWaitingForUser() ? STRUCTURE_REQUEST_TIMEOUT_MS
                                : Math.max(0, lastUserAnswerTime + STRUCTURE_REQUEST_TIMEOUT_MS - Date.now());
    };

    this.isLoginImpossible = function() {
      return !!loginError;
    };

    /** Tells whether the server has locked the session and waits for a new login. */
    this.isLoginPending = function() {
      return reauthRequestPending;
    };

    /**
     * Reads the structure again as another user logged in: which nodes there are and which are read-only depends on the
     * user. All nodes are requested at once, so that nobody gets the structure of the previous user meanwhile.
     */
    function rereadStructureForUser() {
      Array.from(nodeMap.values()).forEach(function(node) {
        if (node.wasStructureRead())
          node.rereadForUser();
      });
    }

    /** Hides the node from the user, with the nodes below it. */
    function hideNode(parentNode, node) {
      parentNode.hide(node);
      forgetHiddenNode(node);
    }

    function forgetHiddenNode(node) {
      node.invalidate();
      nodeMap.delete(node.id());
      node.forEachChildImmediate(forgetHiddenNode);
    }

    this.resubscribe = function(item) {
          if (item.isStructureNeeded()) { //we need to refetch this
            item.async.fetch();
            item.async.onDone(function(node){
              node.forEachChild(function(child){
                if (child.isStructureNeeded()) {
                  appConnection.resubscribe(child);
                }
              })
            }, function(){ }, item);
          }
    };

    this.root = function() {
      return nodeMap.get(proto.SYSTEM_NODE_ID);
    };

    this.services = function() {
      return availableServices;
    };

    this.invalidateAllNodes = function() {
      nodeMap.forEach(function(node) {
        node.invalidate();
      });
    };

    function allocateInstanceId(serviceId) {
      var next = instanceCounters.get(serviceId) || 0;
      instanceCounters.set(serviceId, next + 1);
      return next;
    }

    const CONNECT_TIMEOUT_MS = 30000;
    const PROXY_MIN_COMPAT_VERSION = proto.PROXY_MIN_COMPAT_VERSION;

    // Helper to schedule reconnection with exponential backoff
    function scheduleReconnect(logMessage) {
      if (!autoConnect || !isPrimaryConnection || reconnectTimeoutId) return;
      var delay = reconnectDelayMs;
      // Add jitter (±20%) to prevent thundering herd
      var jitter = delay * 0.2 * (2 * Math.random() - 1);
      delay = Math.round(delay + jitter);
      reconnectTimeoutId = setTimeout(function() {
        reconnectTimeoutId = null;
        if (!socketTransport) return;
        // Ensure proxy state is cleaned up (may already be done by onClosed, but
        // onError can fire without onClose in Node.js — idempotent if already clean)
        cleanupPrimaryConnectionState();
        console.log(logMessage + " (backoff: " + delay + "ms)");
        socketTransport.reconnect(appUrl, proto.BINARY_TYPE);
        createHandler();
      }, delay);
      // Exponential backoff: double up to 30s max
      reconnectDelayMs = Math.min(reconnectDelayMs * 2, MAX_RECONNECT_DELAY_MS);
    }

    function removeServiceConnection(instanceKey, closedByUser) {
      if (serviceConnections.has(instanceKey)) {
        serviceConnections.delete(instanceKey);
        if (appConnection.onServiceConnectionRemoved) {
          appConnection.onServiceConnectionRemoved(instanceKey, closedByUser);
        }
      }
    }

    function makeServiceTransport(serviceId) {
      var transport = new Transport();
      var instanceId = allocateInstanceId(serviceId);
      var instanceKey = serviceId + ':' + instanceId;
      var connectTimeoutId = null;
      var isConnected = false;
      var isClosed = false;
      var pendingSends = [];

      // Cleanup helper - consolidates repeated cleanup pattern
      function cleanup() {
        isConnected = false;
        isClosed = true;
        clearTimeout(connectTimeoutId);
        connectTimeoutId = null;
        serviceInstances.delete(instanceKey);
        removeServiceConnection(instanceKey, !!transport._closedByUser);
        pendingSends = [];
      }

      function wireInstance() {
        connectTimeoutId = setTimeout(function() {
          if (!isConnected && serviceInstances.has(instanceKey)) {
            var service = availableServices.get(serviceId);
            var serviceName = service ? service.name : serviceId;
            console.error("Connecting to service '" + serviceName + "' timed out after " + (CONNECT_TIMEOUT_MS/1000) + " seconds.");
            transport.onerror && transport.onerror({ data: 'Connect timeout' });
            transport.onclose && transport.onclose({ code: 1006, reason: 'Connect timeout' });
            appConnection.sendServiceMessage(serviceId, instanceId, proto.ServiceMessageKind.eDisconnect);
            cleanup();
          }
        }, CONNECT_TIMEOUT_MS);

        serviceInstances.set(instanceKey, {
          onMessage: function(serviceMsg) {
            if (serviceMsg.kind === proto.ServiceMessageKind.eConnected) {
              if (isConnected) return;  // Guard against duplicate eConnected messages
              isConnected = true;
              clearTimeout(connectTimeoutId);
              connectTimeoutId = null;
              pendingSends.forEach(function(bytes) {
                appConnection.sendServiceMessage(serviceId, instanceId, proto.ServiceMessageKind.eData, bytes);
              });
              pendingSends = [];
              transport.onopen && transport.onopen({});
            } else if (serviceMsg.kind === proto.ServiceMessageKind.eData) {
              transport.onmessage && transport.onmessage({ data: serviceMsg.payload });
            } else if (serviceMsg.kind === proto.ServiceMessageKind.eError) {
              cleanup();
              transport.onerror && transport.onerror({ data: 'Service error' });
              transport.onclose && transport.onclose({ code: 1006, reason: 'Service error' });
            } else if (serviceMsg.kind === proto.ServiceMessageKind.eDisconnect) {
              cleanup();
              transport.onclose && transport.onclose({ code: 1000, reason: 'Service closed' });
            }
          }
        });

        appConnection.sendServiceMessage(serviceId, instanceId, proto.ServiceMessageKind.eConnect);
      }

      wireInstance();

      transport.send = function(bytes) {
        if (isClosed) return;  // Ignore sends after close
        if (isConnected) {
          appConnection.sendServiceMessage(serviceId, instanceId, proto.ServiceMessageKind.eData, bytes);
        } else {
          pendingSends.push(bytes);
        }
      };
      transport.close = function(intentional) {
        if (isClosed) return;
        transport._closedByUser = !!intentional;
        cleanup();
        appConnection.sendServiceMessage(serviceId, instanceId, proto.ServiceMessageKind.eDisconnect);
      };
      transport.readyState = function() {
        if (isClosed) return WebSocket.CLOSED;
        return isConnected ? WebSocket.OPEN : WebSocket.CONNECTING;
      };
      transport.instanceKey = function() {
        return instanceKey;
      };
      // Reconnect with a new service instance (analogous to WebSocketTransport.reconnect)
      transport.reconnect = function(newServiceId) {
        // Clear the old connect timeout to prevent it from killing the new connection
        clearTimeout(connectTimeoutId);
        connectTimeoutId = null;
        serviceId = newServiceId;
        instanceId = allocateInstanceId(serviceId);
        instanceKey = serviceId + ':' + instanceId;
        isConnected = false;
        isClosed = false;
        pendingSends = [];
        wireInstance();
      };

      return { transport: transport, instanceKey: instanceKey };
    }

    this.createServiceTransport = function(serviceId) {
      var result = makeServiceTransport(serviceId);
      serviceConnections.set(result.instanceKey, result.transport);
      return result;
    };

    function isLoggerService(service) {
      return service.type === 'websocketproxy' &&
             service.metadata &&
             service.metadata.proxy_type === 'logserver';
    }

    this.findLoggerService = function(name) {
      for (var service of availableServices.values()) {
        if (isLoggerService(service) && (!name || service.name === name)) {
          return service;
        }
      }
      return null;
    };

    this.findAllLoggerServices = function() {
      var result = [];
      availableServices.forEach(function(service) {
        if (isLoggerService(service)) {
          result.push({ name: service.name, metadata: service.metadata });
        }
      });
      return result;
    };

    var serviceUpdateListeners = [];

    this.addServiceUpdateListener = function(fn) {
      serviceUpdateListeners.push(fn);
    };

    this.removeServiceUpdateListener = function(fn) {
      var idx = serviceUpdateListeners.indexOf(fn);
      if (idx !== -1) serviceUpdateListeners.splice(idx, 1);
    };

    function resendServicesRequest() {
      if (currentMetadata && currentMetadata.compatVersion >= PROXY_MIN_COMPAT_VERSION) {
        console.log("Did not receive services notification within expected interval. Re-requesting services.");
        send(proto.createServicesRequestBytes());
        resetServicesTimeout();
      }
    }

    function resetServicesTimeout() {
      clearTimeout(servicesTimeoutId);
      if (closedIntentionally) return;
      if (currentMetadata && currentMetadata.compatVersion >= PROXY_MIN_COMPAT_VERSION && isPrimaryConnection) {
        servicesTimeoutId = setTimeout(resendServicesRequest, SERVICES_TIMEOUT_MS);
      }
    }

    function clearServicesTimeout() {
      clearTimeout(servicesTimeoutId);
      servicesTimeoutId = null;
    }

    // Stall detection: force-close socket if no server messages for STALL_TIMEOUT_MS
    // while there are active subscriptions expecting data. Without subscriptions,
    // silence is expected and not a stall.
    function hasAnyActiveSubscriptions() {
      for (var node of nodeMap.values()) {
        if (node.hasSubscriptions()) return true;
      }
      return false;
    }

    function startStallDetection() {
      if (stallCheckIntervalId) return;
      lastServerMessageTime = Date.now();
      stallCheckIntervalId = setInterval(function() {
        if (lastServerMessageTime > 0 && !isWaitingForUser() && hasAnyActiveSubscriptions() &&
            Date.now() - lastServerMessageTime > STALL_TIMEOUT_MS) {
          console.log("Connection stalled: no server messages for " + STALL_TIMEOUT_MS + "ms with active subscriptions, forcing reconnect");
          stopStallDetection();
          socketTransport.close();
        }
      }, STALL_CHECK_INTERVAL_MS);
    }

    function stopStallDetection() {
      clearInterval(stallCheckIntervalId);
      stallCheckIntervalId = null;
    }

    this._startStallDetection = startStallDetection;

    function cleanupPrimaryConnectionState() {
      if (!isPrimaryConnection) return;
      // Notify service instances of disconnect
      var keysToDisconnect = Array.from(serviceConnections.keys());
      keysToDisconnect.forEach(function(instanceKey) {
        if (serviceInstances.has(instanceKey)) {
          serviceInstances.get(instanceKey).onMessage({ kind: proto.ServiceMessageKind.eDisconnect });
        }
      });
      serviceConnections.clear();
      serviceInstances.clear();
      instanceCounters.clear();
      availableServices.clear();
      currentMetadata = null;
      requests = [];
      stopStallDetection();
    }

    this.onServicesReceived = function(services, metadata) {
      currentMetadata = metadata;

      // Build set of received service IDs
      var receivedServiceIds = new Set(services.map(function(s) { return Number(s.serviceId); }));

      // Remove connections for services that are no longer present
      if (isPrimaryConnection) {
        var removedInstanceKeys = [];
        serviceConnections.forEach(function(conn, instanceKey) {
          var serviceId = Number(instanceKey.split(':')[0]);
          if (!receivedServiceIds.has(serviceId)) {
            removedInstanceKeys.push(instanceKey);
          }
        });
        removedInstanceKeys.forEach(function(instanceKey) {
          // Send disconnect to service transport - this will trigger onclose which handles cleanup
          if (serviceInstances.has(instanceKey)) {
            serviceInstances.get(instanceKey).onMessage({ kind: proto.ServiceMessageKind.eDisconnect });
          }
        });
      }

      availableServices.clear();
      services.forEach(function(service) {
        // Convert serviceId to Number for consistent Map key type (protobufjs v7 returns Long for uint64)
        availableServices.set(Number(service.serviceId), service);
      });

      serviceUpdateListeners.slice().forEach(function(fn) {
        try { fn(); } catch (e) { console.error("Service update listener threw:", e); }
      });

      if (!isPrimaryConnection) {
        return;
      }

      if (appConnection.onServicesUpdated) {
        appConnection.onServicesUpdated();
      }

      resetServicesTimeout();
    };

    // Normalize host address by stripping ws://, wss://, and trailing slashes
    function normalizeHost(host) {
      if (!host) return host;
      return host.replace(/^wss?:\/\//, '').replace(/\/$/, '');
    }

    this.findProxyService = function(addr, port) {
      var portStr = String(port);
      var normalizedAddr = normalizeHost(addr);
      // Use for...of to allow early exit when found (forEach can't break)
      for (var service of availableServices.values()) {
        var serviceIp = service.metadata && service.metadata.ip_address;
        if (service.type === 'websocketproxy' &&
            serviceIp &&
            service.metadata.port &&
            service.metadata.proxy_type === 'studioapi') {
          var serviceAddr = normalizeHost(serviceIp);
          if (serviceAddr === normalizedAddr && service.metadata.port === portStr) {
            return service;
          }
        }
      }
      return null;
    };

    this.isProxyAvailable = function(addr, port) {
      return !!this.findProxyService(addr, port);
    };

    this.connectViaProxy = function(addr, port, existingConnection) {
      var service = this.findProxyService(addr, port);
      if (!service) {
        return Promise.reject("No matching proxy service found for " + addr + ":" + port);
      }

      var proxyConnection;
      var newServiceId = Number(service.serviceId);

      if (existingConnection) {
        // Reconnect existing transport with new service instance — preserves nodes and callbacks
        proxyConnection = existingConnection;
        var transport = proxyConnection._getTransport();
        // Set onopen to trigger handler recreation (the original onopen
        // was overwritten by the first connectViaProxy call's new-connection handler)
        transport.onopen = function() {
          proxyConnection._startStallDetection();
          proxyConnection._triggerReconnect();
        };
        // Transport.reconnect() allocates a new instance and fires onopen when connected
        transport.reconnect(newServiceId);
        var instanceKey = transport.instanceKey();
        proxyConnection.instanceKey = instanceKey;
        serviceConnections.set(instanceKey, proxyConnection);
      } else {
        var result = makeServiceTransport(newServiceId);
        proxyConnection = new obj.AppConnection(result.transport, notificationListener, autoConnect);
        proxyConnection.instanceKey = result.instanceKey;
        proxyConnection.siblingKey = addr + ':' + port;
        serviceConnections.set(result.instanceKey, proxyConnection);
      }

      // Wait for connection AND structure to be ready before resolving
      return new Promise(function(resolve, reject) {
        var settled = false;

        function rejectOnce(err) {
          if (!settled) {
            settled = true;
            reject(err);
          }
        }

        if (!existingConnection) {
          var transport = proxyConnection._getTransport();
          transport.onopen = function() {
            proxyConnection._startStallDetection();
            if (appConnection.onServiceConnectionEstablished) {
              appConnection.onServiceConnectionEstablished(proxyConnection, proxyConnection.instanceKey);
            }
            // Wait for structure before resolving
            var sys = proxyConnection.root();
            sys.async.onDone(function() {
              if (!settled) {
                settled = true;
                resolve(proxyConnection);
              }
            }, function() {
              rejectOnce(new Error('Connection closed before structure'));
            }, sys);
          };
          transport.onerror = function(event) {
            rejectOnce(new Error(event.data || 'Connection error'));
          };
          transport.onclose = function(event) {
            rejectOnce(new Error(event.reason || 'Connection closed'));
          };
        } else {
          // For reconnection, the AppConnection's onReady() calls resubscribe(systemNode).
          // We just need to wait for structure to resolve the promise.
          var sys = proxyConnection.root();
          sys.async.onDone(function() {
            if (!settled) {
              settled = true;
              resolve(proxyConnection);
            }
          }, function() {
            rejectOnce(new Error('Connection closed before structure'));
          }, sys);
        }
      });
    };

    this.onServiceMessage = function(serviceMessage) {
      // Convert to Number for consistent key type (protobufjs v7 returns Long for uint64)
      var instanceKey = Number(serviceMessage.serviceId) + ':' + Number(serviceMessage.instanceId || 0);
      var instanceHandler = serviceInstances.get(instanceKey);
      if (instanceHandler) {
        instanceHandler.onMessage(serviceMessage);
      }
    };

    this.sendServiceMessage = function(serviceId, instanceId, kind, payload) {
      var serviceMessage = proto.ServiceMessage.create({
        serviceId: serviceId,
        instanceId: instanceId,
        kind: kind
      });
      if (payload) {
        serviceMessage.payload = payload;
      }
      var msg = proto.Container.create();
      msg.messageType = proto.ContainerType.eServiceMessage;
      msg.serviceMessage = [serviceMessage];
      send(proto.Container.encode(msg).finish());
    };

    // Returns true if proxy protocol is supported (compat >= PROXY_MIN_COMPAT_VERSION)
    // When true, backends are accessed via ServiceMessage tunneling, not direct connections
    this.supportsProxyProtocol = function() {
      if (typeof process !== 'undefined' && process.env && process.env.CDP_FORCE_DIRECT_MODE === '1')
        return false;
      return currentMetadata && currentMetadata.compatVersion >= PROXY_MIN_COMPAT_VERSION;
    };

    onMessage = function(evt) {
      if (closedIntentionally) return;
      handler.handle(evt.data);
    };
    onError = function (ev) {
      if (closedIntentionally) return;
      console.log("Socket error: " + ev.data);
      // Schedule reconnect on error if close doesn't fire (Node.js ws behavior)
      scheduleReconnect("Retrying reconnect after error...");
    };
    onOpen = function() {
      // Clear any pending reconnect timeout since we're now connected
      clearTimeout(reconnectTimeoutId);
      reconnectTimeoutId = null;
      reconnectDelayMs = INITIAL_RECONNECT_DELAY_MS;
      hasNotifiedDisconnect = false; // Reset disconnect guard for next cycle
      startStallDetection();
      // Note: For proxy connections, connectViaProxy overwrites transport.onopen
      // and calls _startStallDetection() there instead.
      // Primary handler recreation happens in scheduleReconnect before reconnect().
      isReconnected = hasConnectedBefore;
      hasConnectedBefore = true;
    };
    onClosed = function (event) {
      if (closedIntentionally) return;

      var reason;

      if (event.code == 1000)
        reason = "Normal closure, meaning that the purpose for which the connection was established has been fulfilled.";
      else if (event.code == 1001)
        reason = "An endpoint is \"going away\", such as a server going down or a browser having navigated away from a page.";
      else if (event.code == 1002)
        reason = "An endpoint is terminating the connection due to a protocol error";
      else if (event.code == 1003)
        reason = "An endpoint is terminating the connection because it has received a type of data it cannot accept (e.g., an endpoint that understands only text data MAY send this if it receives a binary message).";
      else if (event.code == 1004)
        reason = "Reserved. The specific meaning might be defined in the future.";
      else if (event.code == 1005)
        reason = "No status code was actually present.";
      else if (event.code == 1006)
        reason = "The connection was closed abnormally, e.g., without sending or receiving a Close control frame";
      else if (event.code == 1007)
        reason = "An endpoint is terminating the connection because it has received data within a message that was not consistent with the type of the message (e.g., non-UTF-8 [http://tools.ietf.org/html/rfc3629] data within a text message).";
      else if (event.code == 1008)
        reason = "An endpoint is terminating the connection because it has received a message that \"violates its policy\". This reason is given either if there is no other suitable reason, or if there is a need to hide specific details about the policy.";
      else if (event.code == 1009)
        reason = "An endpoint is terminating the connection because it has received a message that is too big for it to process.";
      else if (event.code == 1010) // Note that this status code is not used by the server, because it can fail the WebSocket handshake instead.
        reason = "An endpoint (client) is terminating the connection because it has expected the server to negotiate one or more extension, but the server didn't return them in the response message of the WebSocket handshake. Specifically, the extensions that are needed are: " + event.reason;
      else if (event.code == 1011)
        reason = "A server is terminating the connection because it encountered an unexpected condition that prevented it from fulfilling the request.";
      else if (event.code == 1015)
        reason = "The connection was closed due to a failure to perform a TLS handshake (e.g., the server certificate can't be verified).";
      else
        reason = "Unknown reason";

      console.log("Socket close: " + reason);

      // Notify lifecycle callback once per disconnect (not on each reconnection attempt)
      if (!hasNotifiedDisconnect && appConnection.onDisconnected) {
        hasNotifiedDisconnect = true;
        appConnection.onDisconnected();
      }

      stopStallDetection();
      clearServicesTimeout();
      clearTimeout(reconnectTimeoutId);
      reconnectTimeoutId = null;
      reauthRequestPending = false;  // Reset to allow reauth on reconnect
      cleanupPrimaryConnectionState();

      scheduleReconnect("Trying to reconnect " + appUrl);
    };

    socketTransport.onopen = onOpen;
    socketTransport.onclose = onClosed;
    socketTransport.onmessage = onMessage;
    socketTransport.onerror = onError;

    function composeUrl(url) {
      var result = (location.protocol=="https:" ? proto.WSS_PREFIX : proto.WS_PREFIX) + url; //default
      if (URL.canParse(url)) {
        var u = new URL(url);
        if (u.protocol && u.host) {
          if (u.protocol=="https:")
            result = proto.WSS_PREFIX + u.host;
          else if (u.protocol=="http:")
            result = proto.WS_PREFIX + u.host;
          else
           result = u.origin;
        }
      }
      return result;
    }

    function canSend() {
      return socketTransport.readyState() == WebSocket.OPEN
        && (handler.isReady() || (!wasReady && !handler.isLoginPending())); // no nodes to send for before that
    }

    function send(message) {
      if (!socketTransport) return;  // Connection was closed
      if (canSend())
        socketTransport.send(message);
      else if (!wasReady) // else onReady() requests everything again, as the nodes can have new ids
        requests.push(message);
    }

    /** Sends a change if connected and logged in, and returns whether it did. Later it could be another user's change. */
    function sendChange(message) {
      var isSent = !!socketTransport && (!wasReady || canSend());
      if (isSent)
        send(message);
      else
        console.log("Not connected or not logged in, the change was not sent");
      return isSent;
    }

    function flushRequests() {
      if (!socketTransport) return;  // Connection was closed
      for (var i = 0; i < requests.length; i++) {
        socketTransport.send(requests[i]);
      }
      requests = [];
    }

    this.makeStructureRequest = function(id) {
      var msg = proto.Container.create();
      msg.messageType = proto.ContainerType.eStructureRequest;
      if (id != proto.SYSTEM_NODE_ID) {
        msg.structureRequest = [id];
      }
      send(proto.Container.encode(msg).finish());
    };

    this.makeGetterRequest = function(id, fs, sampleRate, stop) {
      var msg = proto.Container.create();
      var request = proto.ValueRequest.create();
      request.nodeId = id;
      request.fs = fs;
      if (sampleRate !== undefined) {
        request.sampleRate = sampleRate;
      }
      if (stop) {
        request.stop = stop;
      } else {
        request.inactivityResendInterval = INACTIVITY_RESEND_INTERVAL_S;
      }
      msg.messageType = proto.ContainerType.eGetterRequest;
      msg.getterRequest = [request];
      send(proto.Container.encode(msg).finish());
    };

    this.makeEventRequest = function(id, startingFrom, stop) {
      var msg = proto.Container.create();
      var request = proto.EventRequest.create();
      request.nodeId = id;
      if (stop) {
        request.stop = stop;
      } else {
        request.inactivityResendInterval = INACTIVITY_RESEND_INTERVAL_S;
      }
      if (startingFrom != undefined) {
        request.startingFrom = startingFrom;
      }
      msg.messageType = proto.ContainerType.eEventRequest;
      msg.eventRequest = [request];
      send(proto.Container.encode(msg).finish());
    };

    this.makeChildAddRequest = function(id, name, modelName){
      var msg = proto.Container.create();
      var request = proto.ChildAdd.create();
      request.parentNodeId = id;
      request.childName = name;
      request.childTypeName = modelName;
      msg.messageType = proto.ContainerType.eChildAddRequest;
      msg.childAddRequest = [request];
      sendChange(proto.Container.encode(msg).finish());
    }

    this.makeChildRemoveRequest = function(id, name){
      var msg = proto.Container.create();
      var request = proto.ChildRemove.create();
      request.parentNodeId = id;
      request.childName = name;
      msg.messageType = proto.ContainerType.eChildRemoveRequest;
      msg.childRemoveRequest = [request];
      sendChange(proto.Container.encode(msg).finish());
    }

    this.makeSetterRequest = function(id, type, value, timestamp) {
      var msg = proto.Container.create();
      var request = proto.VariantValue.create();
      request.nodeId = id;
      if (timestamp) {
        request.timestamp = timestamp;
      }
      proto.valueToVariant(request, type, value);
      msg.messageType = proto.ContainerType.eSetterRequest;
      msg.setterRequest = [request];
      return sendChange(proto.Container.encode(msg).finish());
    };

    function makeReauthRequest(dict, metadata) {
      // Set flag BEFORE async to prevent race condition with rapid AUTH_RESPONSE_EXPIRED errors
      reauthRequestPending = true;
      proto.CreateAuthRequest(dict, metadata.challenge)
        .then(function(request){
          var msg = proto.Container.create();
          msg.messageType = proto.ContainerType.eReauthRequest;
          msg.reAuthRequest = request;
          metadata.requestedUserId = request.userId;
          send(proto.Container.encode(msg).finish());
        })
        .catch(function(err) {
          console.error("Failed to create reauth request:", err);
          reauthRequestPending = false;
        });
    };

    function addChildNode(parentNode, protoNode) {
      var newNode = new AppNode(appConnection, protoNode.info.nodeId);
      newNode.update(parentNode, protoNode.info);
      nodeMap.set(protoNode.info.nodeId, newNode);
      parentNode.add(newNode);
    }

    /** Takes a hidden node into use again, with its subscriptions, as the user may see it. */
    function showNode(parentNode, node, protoNode) {
      node.revalidate();
      nodeMap.set(protoNode.info.nodeId, node);
      node.update(parentNode, protoNode.info);
      if (node.wasStructureRead())
        node.rereadForUser();
    }

    function parseChildNode(parentNode, protoNode) {
      var node = parentNode.child(protoNode.info.name);
      var hiddenNode = node ? undefined : parentNode.takeHidden(protoNode.info.name);
      if (node && !node.isValid()) { // it was hidden with its parent
        showNode(parentNode, node, protoNode);
      } else if (node) {
        if (node.id() != protoNode.info.nodeId) {
          //node id has changed after reconnect
          nodeMap.delete(node.id());
          nodeMap.set(protoNode.info.nodeId, node);
        }
        node.update(parentNode, protoNode.info);
      } else if (hiddenNode) {
        showNode(parentNode, hiddenNode, protoNode);
        parentNode.add(hiddenNode);
      } else {
        addChildNode(parentNode, protoNode);
      }
    }

    function removeMissingChildNodesByNames(parentNode, names) {
      // Collect nodes to remove first to avoid modifying Map during iteration
      // Use forEachChildImmediate to iterate directly without structureFetched check
      // (during structure parsing, structureFetched is false until done() is called)
      var toRemove = [];
      parentNode.forEachChildImmediate(function (childNode, name) {
        if (names.indexOf(name) === -1) {
          toRemove.push(childNode);
        }
      });
      toRemove.forEach(function(childNode) {
        if (parentNode.isRereadForUser()) {
          hideNode(parentNode, childNode);
        } else {
          parentNode.remove(childNode);
          nodeMap.delete(childNode.id());
        }
      });
    }

    function parseNodes(parentNode, protoNode) {
      var names = [];
      for (var n = 0; n < protoNode.node.length; n++) {
        names.push(protoNode.node[n].info.name);
        if (parentNode)
          parseChildNode(parentNode, protoNode.node[n]);
      }
      if (parentNode)
        removeMissingChildNodesByNames(parentNode, names);
    }

    function parseSystemNode(node, protoNode){
      node.update(systemNode,protoNode.info);
      parseNodes(node, protoNode);
    }

    function parseStructureResponse(protoResponse) {
      for (var i = 0; i < protoResponse.length; i++) {
        var protoNode = protoResponse[i];
        var node = nodeMap.get(protoNode.info.nodeId);
        if (!node)
          continue; // removed since it was requested
        if (protoNode.info.nodeId != proto.SYSTEM_NODE_ID) {
          parseNodes(node, protoNode);
        } else {
          parseSystemNode(node, protoNode);
        }
        node.done();
      }
    }

    function parseGetterResponse(protoResponse) {
      for (var i = 0; i < protoResponse.length; i++) {
        var variantValue = protoResponse[i];
        var node = nodeMap.get(variantValue.nodeId);
        if (node) {
          node.receiveValue(proto.valueFromVariant(variantValue, node.info().valueType), variantValue.timestamp);
        }
      }
    }

    function parseStructureChangeResponse(protoResponse) {
      for (var i = 0; i < protoResponse.length; i++) {
        var invalidatedId = protoResponse[i];
        var node = nodeMap.get(invalidatedId);
        if (node)
          node.async.fetch();
      }
    }

    function parseEventResponse(protoResponse) {
      for (var i = 0; i < protoResponse.length; i++) {
        var variantValue = protoResponse[i];
        for (var j = 0; j < variantValue.nodeId.length; j++) {
          var node = nodeMap.get(variantValue.nodeId[j]);
          if (node){
            var event = {
              id: variantValue.id,
              sender: variantValue.sender,
              code: variantValue.code,
              status: variantValue.status,
              timestamp: variantValue.timestamp,
              data: variantValue.data,
              ackHandlerNodeName: variantValue.ackHandlerNodeName,
              ackHandlerParamDataNames: variantValue.ackHandlerParamDataNames
            };
            // the server lists the node it sent the event for first, then the other nodes of the connection
            node.receiveEvent(event, j === 0);
          }
        }
      }
    }

    function reauthenticate(userAuthResult, metadata) {
      var request = new studio.api.Request(metadata.systemName, metadata.applicationName, metadata.cdpVersion, metadata.systemUseNotification, userAuthResult);
      notificationListener.credentialsRequested(request)
        .then(function(dict){
          makeReauthRequest(dict, metadata);
        })
        .catch(function(err){
          reauthRequestPending = false;  // Allow retry on next eAUTH_RESPONSE_EXPIRED
          console.log("Authentication failed.", err)
        });
    }

    function parseReauthResponse(protoResponse, metadata) {
      reauthRequestPending = false;
      if (!proto.isLoginGranted(protoResponse.resultCode)) {
        var userAuthResult = new studio.api.UserAuthResult(protoResponse.resultCode, protoResponse.resultText, protoResponse.additionalChallengeResponseRequired);
        reauthenticate(userAuthResult, metadata);
      } else if (metadata.userId !== metadata.requestedUserId) {
        metadata.userId = metadata.requestedUserId;
        rereadStructureForUser();
      }
    }

    function parseErrorResponse(protoResponse, metadata) {
      var isLoginRequired = protoResponse.code == proto.RemoteErrorCode.eAUTH_RESPONSE_EXPIRED;
      if (isLoginRequired) // also while the user is logging in, as the server accepts only the last challenge it sent
        metadata.challenge = protoResponse.challenge;
      if (!reauthRequestPending && isLoginRequired) {
        reauthRequestPending = true;  // Set BEFORE async to prevent duplicate reauth calls
        var userAuthResult = new studio.api.UserAuthResult(proto.AuthResultCode.eReauthenticationRequired, protoResponse.text, null);
        reauthenticate(userAuthResult, metadata);
      }
      else
        console.log("Received error response with code " + protoResponse.code
          + ' and text: "' + protoResponse.text + '"');
    }

    function handleIncomingContainer(protoContainer, metadata) {
      lastServerMessageTime = Date.now(); // Update stall detection timestamp
      // Set currentMetadata from Hello message immediately (not just on ServicesNotification)
      // This ensures supportsProxyProtocol() works before ServicesNotification arrives
      if (!currentMetadata && metadata) {
        currentMetadata = metadata;
        // Start services timeout for primary connections with proxy support
        // This handles the case where ServicesNotification is never received
        if (isPrimaryConnection && metadata.compatVersion >= PROXY_MIN_COMPAT_VERSION && !servicesTimeoutId) {
          resetServicesTimeout();
        }
      }
      switch(protoContainer.messageType){
        case proto.ContainerType.eStructureResponse:
          parseStructureResponse(protoContainer.structureResponse);
          break;
        case proto.ContainerType.eGetterResponse:
          parseGetterResponse(protoContainer.getterResponse);
          break;
        case proto.ContainerType.eStructureChangeResponse:
          parseStructureChangeResponse(protoContainer.structureChangeResponse);
          break;
        case proto.ContainerType.eEventResponse:
          parseEventResponse(protoContainer.eventResponse);
          break;
        case proto.ContainerType.eCurrentTimeResponse:
          break;
        case proto.ContainerType.eReauthResponse:
          parseReauthResponse(protoContainer.reAuthResponse, metadata);
          break;
        case proto.ContainerType.eRemoteError:
          parseErrorResponse(protoContainer.error, metadata);
          break;
        case proto.ContainerType.eServicesNotification:
          if (protoContainer.servicesNotification && protoContainer.servicesNotification.services) {
            appConnection.onServicesReceived(protoContainer.servicesNotification.services, metadata);
          }
          break;
        case proto.ContainerType.eServiceMessage:
          if (protoContainer.serviceMessage) {
            protoContainer.serviceMessage.forEach(function(msg) {
              appConnection.onServiceMessage(msg);
            });
          }
          break;
        default:
          //TODO: Indicate error to Client
      }
      flushRequests();
    }

    this._getTransport = function() {
      return socketTransport;
    };

    /** Forgets a login whose connection was closed. Returns whether the user is still about to log in. */
    this._endLogin = function() {
      if (!handler.isLoginPending())
        return false;
      createHandler();
      return isWaitingForUser();
    };

    // Prepares a proxy connection for a new login (called by connectViaProxy on reconnect), see onReady()
    this._triggerReconnect = function() {
      createHandler();
    };

    /**
     * Close this connection.
     * For proxy connections, this sends a disconnect message through the service tunnel.
     * For primary connections, this closes the WebSocket.
     */
    this.close = function() {
      closedIntentionally = true;
      stopStallDetection();
      clearTimeout(reconnectTimeoutId);
      reconnectTimeoutId = null;
      clearServicesTimeout();
      reauthRequestPending = false;
      cleanupPrimaryConnectionState();
      if (socketTransport) {
        var transport = socketTransport;
        socketTransport = null;  // Guard against double-close
        transport.close(true);
      }
    };
  };

  return obj;
})(studio.protocol);

/**
 * The studio.api namespace.
 * @exports studio.api
 * @namespace
 * @expose
 */
studio.api = (function(internal) {
  var obj = {};

  /**
   * Creates an instance of INode
   *
   * @param {AppNode} appNode
   * @this INode
   * @constructor
   */
  function INode(appNode) {
    var node = appNode;
    var instance = this;

    /**
     * Get nodes valid state
     *
     * @returns {bool} node state becomes not valid after node is removed or it is not in the tree anymore.
     */
    this.isValid = function() {
      return node.isValid();
    };

    /**
     * Get nodes name.
     *
     * @returns {string} A node name.
     */
    this.name = function() {
      return node.name();
    };

    this.info = function() {
      return node.info();
    };
    /**
     * Access the last known value.
     *
     * @returns {number} A value last sent or received on the node.
     */
    this.lastValue = function() {
      return node.lastValue();
    };

    /**
     * Iteration callback used by forEachChild.
     *
     * @callback iteratorCallback
     * @param {INode} childNode
     */

    /**
     * Iterate over children of current node.
     *
     * Iteration starts when structure for the node is received.
     * @param {iteratorCallback} iteratorCallback
     */
    this.forEachChild = function(iteratorCallback) {
      appNode.forEachChild(function(internalNode) {
        iteratorCallback(new INode(internalNode));
      });
    };

    /**
     * Request named child node of this node.
     * Returns synchronously for cached nodes.
     *
     * @param name
     * @returns {Promise.<INode>} Promise that resolves to INode or rejects if child not found.
     */
    this.child = function(name) {
      // SystemNode provides synchronous child access
      if (node.applicationNodes) {
        var childNode = node.child(name);
        if (childNode) {
          return Promise.resolve(new INode(childNode));
        } else {
          return Promise.reject("Child named '" + name + "' not found");
        }
      }

      // Helper to resolve a child node, fetching structure if needed
      function resolveChild(childNode, resolve, reject) {
        if (!childNode) {
          reject("Child named '" + name + "' not found");
          return;
        }
        var iNode = new INode(childNode);
        if (!childNode.isStructureFetched()) {
          childNode.async.fetch();
          childNode.async.onDone(resolve, reject, iNode);
        } else {
          resolve(iNode);
        }
      }

      // AppNode - async access for children that may need structure fetching
      if (node.isValid()) {
        return new Promise(function (resolve, reject) {
          if (node.isStructureFetched()) {
            resolveChild(node.child(name), resolve, reject);
          } else {
            node.async.fetch();
            node.async.onDone(function () {
              resolveChild(node.child(name), resolve, reject);
            }, reject, new INode(node))
          }
        });
      } else {
        return new Promise(function (resolve, reject) {
          reject("Child named '" + name + "' not found. Parent node is invalid");
        });
      }
    };

    /**
     * Value callback used by subscribe.
     *
     * @callback valueConsumer
     * @param {number} value
     * @param {number} timestamp
     */

    /**
     * Subscribe to value changes on this node.
     *
     * @param {valueConsumer} valueConsumer
     * @param {fs} Maximum frequency that value updates are expected (controls how many changes are sent in a single packet). Defaults to 5 hz.
     * @param {sampleRate} Maximum amount of value updates sent per second (controls the amount of data transferred). Zero means all samples must be provided. Defaults to 0.
     */
    this.subscribeToValues = function(valueConsumer, fs=5, sampleRate=0) {
      node.async.subscribeToValues(valueConsumer, fs, sampleRate);
    };

    /**
     * Subscribe to node child value changes on this node.
     *
     * @param {string} name
     * @param {valueConsumer} valueConsumer
     * @param {fs} Maximum frequency that value updates are expected (controls how many changes are sent in a single packet). Defaults to 5 hz.
     * @param {sampleRate} Maximum amount of value updates sent per second (controls the amount of data transferred). Zero means all samples must be provided. Defaults to 0.
     */
    this.subscribeToChildValues = function(name, valueConsumer, fs=5, sampleRate=0) {
      instance.child(name).then(function (child) {
        child.subscribeToValues(valueConsumer, fs, sampleRate);
      }).catch(function (err) {
        console.log("subscribeToChildValues() Child not found: " + name, err);
      });
    };

    /**
     * Unsubscribe given callback from value changes on this node.
     *
     * @param {valueConsumer}
     */
    this.unsubscribeFromValues = function(valueConsumer) {
      node.async.unsubscribeFromValues(valueConsumer);
    };

    /**
     * Unsubscribe given callback from child value changes on this node.
     *
     * @param {string} name
     * @param {valueConsumer}
     */
    this.unsubscribeFromChildValues = function(name, valueConsumer) {
      instance.child(name).then(function (child) {
        child.unsubscribeFromValues(valueConsumer);
      }).catch(function (err) {
        console.log("unsubscribeFromChildValues() Child not found: " + name, err);
      });
    };

    /**
     * Structure callback used by structure subscribe/unsubscribe.
     *
     * @callback structureConsumer
     * @param {string} node name
     * @param {number} change - At root level: ADD (1), DISCONNECT (3), or RECONNECT (2).
     *   At other nodes: ADD (1) or REMOVE (0). See studio.api.structure.
     */

    /**
     * Subscribe to structure changes on this node.
     *
     * @param {structureConsumer} structureConsumer
     */
    this.subscribeToStructure = function(structureConsumer) {
      node.async.subscribeToStructure(structureConsumer);
    };

    /**
     * Unsubscribe given callback from structure changes on this node.
     *
     * @param {structureConsumer} structureConsumer
     */
    this.unsubscribeFromStructure = function(structureConsumer) {
      node.async.unsubscribeFromStructure(structureConsumer);
    };


    /**
     * Subscribe to events on this node.
     *
     * @param {eventConsumer} eventConsumer
     * @param {startingFrom} If given, past events from this timestamp (in UTC nanotime, 0 for all) are passed on once.
     *   If not, only the events from the moment of subscription are.
     */
    this.subscribeToEvents = function(eventConsumer, startingFrom) {
      node.async.subscribeToEvents(eventConsumer, startingFrom);
    };

    /**
     * Unsubscribe given callback from events on this node.
     *
     * @param {eventConsumer} eventConsumer
     */
    this.unsubscribeFromEvents = function(eventConsumer) {
      node.async.unsubscribeFromEvents(eventConsumer);
    };

    /**
     * Add child Node to this Node.
     *
     * @param {name} Name for the new node
     * @param {modelName} Model name to be used for adding the new node
     */
    this.addChild = function(name, modelName) {
      node.async.addChild(name, modelName);
    };

    /**
     * Remove child Node from this Node.
     *
     * @param {name} Name of the child to be removed
     */
    this.removeChild = function(name) {
      node.async.removeChild(name);
    };

    /**
     * Set nodes value
     *
     * @param value
     * @param timestamp (NOTE: setting with timestamp not yet supported)
     * @returns {boolean} false when the value has no effect, as the node is read-only for the logged in user, the
     *   user has to log in first or there is no connection.
     */
    this.setValue = function(value, timestamp) {
      return node.async.sendValue(value, timestamp);
    };
  }

  obj.structure = internal.structure;

  obj.UserAuthResult = function(code, text, additionalCredentials) {
    this.code = function() {
      return code;
    }
    this.text = function() {
      return text;
    }
    this.additionalCredentials = function() {
      return additionalCredentials;
    }
  }

  obj.Request = function(systemName, applicationName, cdpVersion, systemUseNotification, userAuthResult) {
    this.systemName = function() {
      return systemName;
    }
    this.applicationName = function() {
      return applicationName;
    }
    this.cdpVersion = function() {
      return cdpVersion;
    }
    this.systemUseNotification = function() {
      return systemUseNotification;
    }
    this.userAuthResult = function() {
      return userAuthResult;
    }
  }

  /**
   * Creates an instance of Client
   *
   * @param studioURL String containing the address and port of StudioAPI server separated by colon character
   * @param notificationListener Object returning two functions: applicationAcceptanceRequested(AuthRequest) and credentialsRequested(AuthRequest). Function credentialsRequested must return a Promise of dictionary containing 'Username' and 'Password' as keys for authentication.
   *
   * @this Client
   * @constructor
   */
  obj.Client = function(studioURL, notificationListener, autoConnect = true) {
    var findNodeCacheInvalidator = null;  // Set after findNodeCache is created

    var system = new internal.SystemNode(studioURL, notificationListener, function(appName) {
      // Called on app structure changes (ADD, DISCONNECT, or RECONNECT)
      findNodeCacheInvalidator(appName);
    });

    /**
     * Request root node.
     *
     * @returns {Promise.<INode>} A promise containing root node when fulfilled.
     */
    this.root = function(){
      return new Promise(function(resolve, reject) {
        system.onConnect(function(system){
          resolve(new INode(system));
        }, reject, autoConnect);
      });
    };

    /**
     * Close all connections.
     */
    this.close = function() {
      system.close();
    };

    var findNodeCache = (function() {
      var memoize = {}; // by path, the promise with the parent and the node once known

      function f(promise, nodeName, index, arr) {
        var path = arr.slice(0,index+1).join('.');
        var cached = memoize[path];
        if (cached && (!cached.parent || cached.parent.isValid()) && (!cached.node || cached.node.isValid()))
          return cached.promise;

        var entry = memoize[path] = { parent: null, node: null };
        function forget() { // a node that is not there now can appear later
          if (memoize[path] === entry)
            delete memoize[path];
        }
        entry.promise = promise.then(
            function(node) {
              entry.parent = node;
              return node.child(nodeName).then(
                  function(child) {
                    entry.node = child;
                    return child;
                  },
                  function(err) {
                    forget();
                    throw err;
                  });
            },
            function(err) {
              forget();
              throw err && err.code ? err : "Child not found: " + path;
            });
        return entry.promise;
      }

      // Invalidate cache entries for a specific app name (called on structure changes)
      f.invalidateApp = function(appName) {
        Object.keys(memoize).forEach(function(key) {
          if (key === appName || key.startsWith(appName + '.')) {
            delete memoize[key];
          }
        });
      };

      return f;
    })();
    var findNode = findNodeCache;
    findNodeCacheInvalidator = findNodeCache.invalidateApp;
    /**
     * Request node with provided path. Waits indefinitely for the target app
     * to appear if it is not yet available.
     *
     * @param nodePath Dot-separated path to target node (e.g. 'App2.CPULoad').
     * @param options Optional. { timeout: milliseconds } to limit wait time.
     *   Use { timeout: 0 } to fail immediately if the app is not available.
     * @returns {Promise.<INode>} A promise containing requested node when fulfilled.
     */
    this.find = function(nodePath, options) {
      if (!nodePath) {
        return Promise.reject("Child not found: ");
      }
      var pathParts = nodePath.split(".");
      var appName = pathParts[0];
      var self = this;

      function doFind() {
        if (system.loginError(appName)) {
          return Promise.reject(system.loginError(appName));
        }
        // Reject immediately if the app was previously seen but is now disconnected.
        if (system.wasAppSeen(appName) && !system.isAppAvailable(appName)) {
          return Promise.reject(appName + " is not available");
        }
        return pathParts.reduce(findNode, self.root());
      }

      // timeout: 0 means fail immediately if the app is not currently available
      if (options && options.timeout === 0) {
        return doFind();
      }

      // timeout > 0 means wait up to that many ms; no timeout means wait indefinitely
      var timeoutMs = (options && options.timeout > 0) ? options.timeout : 0;

      // Trigger connection before waiting — prevents deadlock when find()
      // is called without a prior root() call. Surface connection errors
      // to the caller instead of swallowing them.
      return self.root().then(function() {
        return system.waitForApp(appName, timeoutMs);
      }).then(function() {
        return doFind();
      });
    };

    this._getAppConnections = function() {
      return system._getAppConnections();
    };

    // --- Logger integration ---

    var SIBLING_POLL_MS = 2000; // Poll interval for discovering new sibling connections
    var LoggerClient = studio.logger ? studio.logger.Client : null;
    var loggerClients = {};
    var loggerPromises = {};
    var pendingLoggerCleanups = [];

    function getPrimaryConnection() {
      return system._getAppConnections()[0];
    }

    function isConnectionAlive(connection) {
      var transport = connection._getTransport();
      return transport && transport.readyState() === WebSocket.OPEN;
    }

    function findLoggerAcrossConnections(name) {
      var connections = system._getAppConnections();
      for (var i = 0; i < connections.length; i++) {
        if (!isConnectionAlive(connections[i])) continue;
        var service = connections[i].findLoggerService(name);
        if (service) {
          return { connection: connections[i], service: service };
        }
      }
      return null;
    }

    function findAllLoggersAcrossConnections() {
      var result = [];
      var connections = system._getAppConnections();
      for (var i = 0; i < connections.length; i++) {
        if (!isConnectionAlive(connections[i])) continue;
        var loggers = connections[i].findAllLoggerServices();
        for (var j = 0; j < loggers.length; j++) {
          result.push(loggers[j]);
        }
      }
      return result;
    }

    function createLoggerFromService(connection, service, cacheKey) {
      var result = connection.createServiceTransport(Number(service.serviceId));
      var loggerClient = new LoggerClient(result.transport, false);
      loggerClients[cacheKey] = loggerClient;
      return loggerClient;
    }

    /**
     * Get a logger client for querying historic data and events (CDP 5.1+).
     * Discovers loggers from all applications in the system, including
     * sibling apps connected via proxy.
     * @param {string} [name] - Logger service name to filter by, e.g. "App.CDPLogger".
     * @param {number} [options.timeout] - Timeout in milliseconds. Without timeout, waits indefinitely until a matching logger appears. timeout: 0 rejects immediately if no matching logger is currently available.
     * @returns {Promise.<studio.logger.Client>}
     */
    this.logger = function(name, options) {
      var timeout = options && options.timeout;
      if (!LoggerClient) {
        return Promise.reject(new Error("Logger client not available"));
      }
      var cacheKey = name || '__default__';
      if (loggerClients[cacheKey] && !loggerClients[cacheKey].disconnected) {
        return Promise.resolve(loggerClients[cacheKey]);
      }
      delete loggerClients[cacheKey];
      if (loggerPromises[cacheKey]) {
        return loggerPromises[cacheKey];
      }

      var promise = new Promise(function(resolve, reject) {
        system.onConnect(function() {
          var primary = getPrimaryConnection();
          if (!primary.supportsProxyProtocol()) {
            reject(new Error("Logger service discovery requires CDP 5.1+"));
            return;
          }
          var found = findLoggerAcrossConnections(name);
          if (found) {
            resolve(createLoggerFromService(found.connection, found.service, cacheKey));
            return;
          }
          // timeout: 0 means fail immediately if no logger is currently available
          if (timeout === 0) {
            reject(new Error("Timeout: no logger service found" + (name ? " for '" + name + "'" : "")));
            return;
          }
          // Wait for matching service to appear on any connection
          var settled = false;
          var timer = null;
          var listenedConnections = [];

          function settle() {
            if (settled) return false;
            settled = true;
            clearTimeout(timer);
            clearInterval(pollInterval);
            listenedConnections.forEach(function(conn) {
              conn.removeServiceUpdateListener(listener);
            });
            var idx = pendingLoggerCleanups.indexOf(cleanup);
            if (idx !== -1) pendingLoggerCleanups.splice(idx, 1);
            return true;
          }

          if (timeout) {
            timer = setTimeout(function() {
              if (settle()) {
                delete loggerPromises[cacheKey];
                reject(new Error("Timeout: no logger service found" + (name ? " for '" + name + "'" : "")));
              }
            }, timeout);
          }

          var pollInterval = null;

          function listener() {
            // Register on any new connections that appeared since last check
            var connections = system._getAppConnections();
            for (var i = 0; i < connections.length; i++) {
              if (listenedConnections.indexOf(connections[i]) === -1) {
                connections[i].addServiceUpdateListener(listener);
                listenedConnections.push(connections[i]);
              }
            }
            var f = findLoggerAcrossConnections(name);
            if (f && settle()) {
              resolve(createLoggerFromService(f.connection, f.service, cacheKey));
            }
          }

          var cleanup = {
            reject: function() {
              if (settle()) {
                delete loggerPromises[cacheKey];
                reject(new Error("Connection closed"));
              }
            }
          };
          pendingLoggerCleanups.push(cleanup);
          // Listen on all current connections for service updates
          var connections = system._getAppConnections();
          for (var i = 0; i < connections.length; i++) {
            connections[i].addServiceUpdateListener(listener);
            listenedConnections.push(connections[i]);
          }
          // Poll for new sibling connections that may appear after proxy discovery
          pollInterval = setInterval(listener, SIBLING_POLL_MS);
        }, reject, autoConnect);
      });

      loggerPromises[cacheKey] = promise;
      function clearPromise() { delete loggerPromises[cacheKey]; }
      promise.then(clearPromise, clearPromise);
      return promise;
    };

    /**
     * Get all available logger services. Resolves immediately if services
     * have already been discovered, otherwise waits for the first update.
     * @returns {Promise.<Array.<{name: string, metadata: Object}>>}
     */
    this.loggers = function() {
      return new Promise(function(resolve, reject) {
        system.onConnect(function() {
          var primary = getPrimaryConnection();
          if (!primary.supportsProxyProtocol()) {
            reject(new Error("Logger service discovery requires CDP 5.1+"));
            return;
          }
          // Check all connections for logger services
          var allLoggers = findAllLoggersAcrossConnections();
          if (allLoggers.length > 0) {
            resolve(allLoggers);
            return;
          }
          // Primary has received services but none are loggers — return current snapshot
          if (primary.services().size > 0) {
            resolve(allLoggers);
            return;
          }
          var settled = false;
          var listenedConnections = [];
          function settle() {
            if (settled) return false;
            settled = true;
            listenedConnections.forEach(function(conn) {
              conn.removeServiceUpdateListener(listener);
            });
            var idx = pendingLoggerCleanups.indexOf(cleanup);
            if (idx !== -1) pendingLoggerCleanups.splice(idx, 1);
            return true;
          }
          function listener() {
            if (settle()) {
              resolve(findAllLoggersAcrossConnections());
            }
          }
          var cleanup = {
            reject: function() {
              if (settle()) {
                reject(new Error("Connection closed"));
              }
            }
          };
          pendingLoggerCleanups.push(cleanup);
          var connections = system._getAppConnections();
          for (var i = 0; i < connections.length; i++) {
            connections[i].addServiceUpdateListener(listener);
            listenedConnections.push(connections[i]);
          }
        }, reject, autoConnect);
      });
    };

    // Wrap close() to clean up logger clients
    var originalClose = this.close;
    this.close = function() {
      Object.keys(loggerClients).forEach(function(key) {
        try { loggerClients[key].disconnect(); } catch (e) {
          console.error("Error disconnecting logger client:", e);
        }
      });
      loggerClients = {};
      loggerPromises = {};
      // Reject all pending logger/loggers promises and remove their listeners
      var cleanups = pendingLoggerCleanups.slice();
      pendingLoggerCleanups = [];
      cleanups.forEach(function(c) { c.reject(); });
      originalClose();
    };

  };

  return obj;
})(studio.internal);

/* --------------------------------------------------------------------------
 * Logger client bundle
 * ------------------------------------------------------------------------ */
studio.logger = (function() {
  var isNode = (typeof process !== 'undefined') && process.versions && process.versions.node && (typeof window === 'undefined');
  if (isNode) {
    return require('./logger/logger-client.js');
  }
  if (typeof window !== 'undefined' && window.cdplogger) {
    return window.cdplogger;
  }
  return null;
})();

/* --------------------------------------------------------------------------
 * Module export (CommonJS/ES Module hybrid)
 * ------------------------------------------------------------------------ */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = studio;
} else if (typeof globalThis !== 'undefined') {
  globalThis.studio = studio;
}

