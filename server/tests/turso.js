/* A stand-in for Turso, so tests can cover the code used online without an account.
   It speaks the same protocol (SQL over HTTP, version 2) on top of a SQLite file. */
import crypto from 'crypto';
import http from 'http';
import { DatabaseSync } from 'node:sqlite';

const toWire = (value) => {
  if (value === null) return { type: 'null' };
  if (typeof value === 'bigint') return { type: 'integer', value: String(value) };
  if (typeof value === 'number') return { type: 'float', value };
  if (typeof value === 'string') return { type: 'text', value };
  return { type: 'blob', base64: Buffer.from(value).toString('base64') };
};
const fromWire = ({ type, value, base64 }) => {
  if (type === 'null') return null;
  if (type === 'integer') return BigInt(value);
  if (type === 'blob') return Buffer.from(base64, 'base64');
  return value;
};

/** One connection to the database. A transaction keeps its stream; anything else opens and closes one per request. */
class Stream {
  constructor(file) {
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA busy_timeout = 5000');
    this.sql = new Map();
  }

  text({ sql, sql_id: id }) {
    return sql ?? this.sql.get(id);
  }

  execute(stmt) {
    const query = this.db.prepare(this.text(stmt));
    query.setReadBigInts(true);
    const args = (stmt.args || []).map(fromWire);
    const columns = query.columns();
    if (columns.length === 0) {
      const { changes, lastInsertRowid } = query.run(...args);
      return { cols: [], rows: [], affected_row_count: Number(changes), last_insert_rowid: String(lastInsertRowid) };
    }
    query.setReturnArrays(true);
    const rows = query.all(...args).map((row) => row.map(toWire));
    return { cols: columns.map((c) => ({ name: c.name, decltype: c.type })), rows, affected_row_count: 0, last_insert_rowid: null };
  }

  batch({ steps }) {
    const results = [];
    const errors = [];
    const holds = (cond) => {
      switch (cond?.type) {
        case undefined: return true;
        case 'ok': return Boolean(results[cond.step]);
        case 'error': return Boolean(errors[cond.step]);
        case 'not': return !holds(cond.cond);
        case 'and': return cond.conds.every(holds);
        case 'or': return cond.conds.some(holds);
        default: throw new Error(`Unknown batch condition: ${cond.type}`);
      }
    };
    for (const { stmt, condition } of steps) {
      let result = null;
      let error = null;
      if (holds(condition)) {
        try { result = this.execute(stmt); } catch (err) { error = sqlError(err); }
      }
      results.push(result);
      errors.push(error);
    }
    return { step_results: results, step_errors: errors };
  }

  handle(request) {
    switch (request.type) {
      case 'execute': return { result: this.execute(request.stmt) };
      case 'batch': return { result: this.batch(request.batch) };
      case 'sequence': this.db.exec(this.text(request)); return {};
      case 'store_sql': this.sql.set(request.sql_id, request.sql); return {};
      case 'close_sql': this.sql.delete(request.sql_id); return {};
      case 'close': this.db.close(); return {};
      default: throw new Error(`Unknown request: ${request.type}`);
    }
  }
}

const sqlError = (err) => ({
  message: `SQLite error: ${err.message}`,
  code: /constraint/i.test(err.message) ? 'SQLITE_CONSTRAINT' : 'SQLITE_ERROR',
});

/** { url, token, requests, stop } — `requests` counts the calls received. */
export async function startTurso(file) {
  const token = crypto.randomBytes(16).toString('hex');
  const streams = new Map();
  const turso = { token, requests: 0 };

  const server = http.createServer(async (req, res) => {
    const reply = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    turso.requests += 1;
    if (req.headers.authorization !== `Bearer ${token}`) return reply(401, { error: 'Unauthorized' });
    if (req.method !== 'POST' || req.url !== '/v2/pipeline') return reply(404, { error: 'Not found' });

    let text = '';
    for await (const chunk of req) text += chunk;
    const { baton, requests } = JSON.parse(text);
    const stream = baton ? streams.get(baton) : new Stream(file);
    if (!stream) return reply(400, { error: 'The stream has expired' });
    streams.delete(baton);

    const results = requests.map((request) => {
      try {
        return { type: 'ok', response: { type: request.type, ...stream.handle(request) } };
      } catch (err) {
        return { type: 'error', error: sqlError(err) };
      }
    });
    let next = null;
    if (stream.db.isOpen) {
      next = crypto.randomUUID();
      streams.set(next, stream);
    }
    reply(200, { baton: next, base_url: null, results });
  });

  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  turso.url = `http://127.0.0.1:${server.address().port}`;
  turso.stop = async () => {
    for (const { db } of streams.values()) db.close();
    server.closeAllConnections();
    await new Promise((resolve) => { server.close(resolve); });
  };
  return turso;
}
