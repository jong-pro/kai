// Page side: wraps WebSocket and reads three outgoing login messages. Never changes what the game sends.
// Frame: [2, idxLo, idxHi, Wrapper{1: name, 2: data}]. Approach after AsaChiri/majsoul-naga (MIT).
(() => {
  const td = new TextDecoder();
  function decode(b) {
    const out = {};
    let p = 0;
    const varint = () => {
      let r = 0, m = 1, c;
      do {
        if (p >= b.length) throw new Error("truncated");
        c = b[p++];
        r += (c & 127) * m;
        m *= 128;
      } while (c & 128);
      return r;
    };
    while (p < b.length) {
      const key = varint(), f = Math.floor(key / 8), t = key % 8;
      if (t === 0) out[f] = varint();
      else if (t === 2) {
        const n = varint();
        if (p + n > b.length) throw new Error("truncated");
        out[f] = b.subarray(p, (p += n));
      } else if (t === 5) p += 4;
      else if (t === 1) p += 8;
      else throw new Error("wire type " + t);
    }
    return out;
  }
  const str = (v) => (v instanceof Uint8Array ? td.decode(v) : "");
  const bytes = (d) =>
    d instanceof ArrayBuffer ? new Uint8Array(d) : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : null;

  function read(url, buf) {
    if (!buf || buf[0] !== 2) return null;
    const w = decode(buf.subarray(3));
    const name = str(w[1]);
    if (!/\.(requestConnection|oauth2Auth|oauth2Login)$/.test(name)) return null;
    const m = decode(w[2] ?? new Uint8Array());
    if (name === ".lq.Route.requestConnection") return { endpoint: url, routeType: m[2] ?? 0, routeId: str(m[3]), platform: str(m[6]) };
    if (name === ".lq.Lobby.oauth2Auth") return { endpoint: url, type: m[1], token: str(m[2]), uid: str(m[3]), clientVersionString: str(m[4]) };
    if (name === ".lq.Lobby.oauth2Login") {
      const v = m[6] instanceof Uint8Array ? decode(m[6]) : {};
      return { endpoint: url, resource: str(v[1]), package: str(v[2]), tag: str(m[11]) };
    }
    return null;
  }

  window.WebSocket = new Proxy(window.WebSocket, {
    construct(target, args) {
      const ws = new target(...args);
      const send = ws.send.bind(ws);
      ws.send = (data) => {
        try {
          const part = read(String(args[0]), bytes(data));
          if (part) window.postMessage({ __msToken: part }, location.origin);
        } catch {
          // never break the game
        }
        return send(data);
      };
      return ws;
    },
  });
})();
