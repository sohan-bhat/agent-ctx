# Cost of running agent-ctx

Prices are the published Cloudflare Workers, Durable Objects and KV prices read on 2026-11-25. The load model is from the hosting study. The study's guesses for rows and token refreshes are replaced by measurements in the local Workers runtime.

## What a person does in a day

| | light | base | heavy |
|---|---|---|---|
| MCP calls | 30 | 100 | 400 |
| reads and writes | 18 and 12 | 60 and 40 | 240 and 160 |
| connected agents | 1 | 3 | 5 |
| token refreshes | 1 | 3 | 5 |
| page requests | 3 | 3 | 3 |
| stored after a year | 1.5 MB | 5 MB | 10 MB |

Access tokens last 24 hours, so each agent refreshes about once a day. The study's guess was 10 refreshes a day for 1 hour tokens.

## Measured rows

In the day test, one base person makes the 100 calls of the load mix. The store is a year old, with 600 items in each of 3 projects. The day has 10 sittings of 10 calls, and each sitting starts with an object that was evicted from memory, so every cache is empty at first.

| | rows read a day | rows written a day |
|---|---|---|
| before, the recall pool read from storage on every call | 23,873 | 616 |
| after, hot state and recall pools kept in memory | 4,629 | 205 |
| security round, call counters written before the work of a call and every stored byte counted | 4,535 | 225 |
| repeated cards merged on write | 4,503 | 225 |
| notes of other projects loaded for a recall with a query | 4,789 | 227 |
| a session with no stop event handed on at the next read | 5,247 | 294 |

Now a call has 52.47 row reads and 2.94 row writes on average. Since the last row a read writes the card and the handoff of every session of the project that has new work and no stop event. The call counters are stored before the work of a call, with a reserve of 5 calls, so no count is lost in a crash. Most reads are the one load of a 400 item recall pool at the start of a sitting.

Measurements in the load test of 200 people and 20,000 calls with young stores were 3.7 rows read and 1.3 written per read call, and 3.4 read and 3.1 written per write call. Each call has 1 KV read and no KV write, and a token refresh has 2 KV reads and 2 KV writes.

## Per person per day

A base person has the following.

- Workers requests 106 = 100 calls + 3 refreshes + 3 page requests
- Durable Object requests 103.2 = 100 + 3 + 4 socket messages ÷ 20
- rows read 5,247 = 100 × 52.47
- rows written 294 = 100 × 2.94
- KV reads 106 = 100 + 3 × 2
- KV writes 6 = 3 × 2
- duration 0.645 GB-s = 103.2 × 0.05 s × 0.125 GB, an estimate that was not measured

A light person has Workers requests 34, Durable Object requests 33.2, rows read 1,574.1 = 30 × 52.47, rows written 88.2 = 30 × 2.94, KV reads 32, KV writes 2.

A heavy person has Workers requests 408, Durable Object requests 403.2, rows read 20,988 = 400 × 52.47, rows written 1,176 = 400 × 2.94, KV reads 410, KV writes 10. A heavy person works in longer sittings, so these reads are overstated.

## Free plan capacity

Each cell is the daily free cap divided by one person's daily use.

| Free cap a day | light | base | heavy |
|---|---|---|---|
| KV writes 1,000 | 500 | 166 | 100 |
| rows written 100,000 | 1,133 | 340 | 85 |
| rows read 5,000,000 | 3,176 | 952 | 238 |
| KV reads 100,000 | 3,125 | 943 | 243 |
| Workers requests 100,000 | 2,941 | 943 | 245 |
| Durable Object requests 100,000 | 3,012 | 968 | 248 |
| storage 5 GB, after a year | 3,333 | 1,000 | 500 |
| duration 13,000 GB-s | 62,650 | 20,155 | 5,158 |

The free plan has room for 500 light people, 166 base people or 85 heavy people. For light and base people the cap on KV writes from token refreshes is hit first and for heavy people the cap on rows written is hit first.

## Paid cost a month

In a month a base person has Workers requests 3,180 = 106 × 30, CPU 15,900 ms = 3,180 × 5 ms, Durable Object requests 3,096, duration 19.35 GB-s, rows read 157,410, rows written 8,820, storage 0.005 GB, KV reads 3,180, KV writes 180.

| Line and rule | 1,000 people | 10,000 people | 100,000 people |
|---|---|---|---|
| base charge $5 | $5.00 | $5.00 | $5.00 |
| Workers requests over 10M at $0.30 a million | $0 | 21.8M × 0.30 = $6.54 | 308M × 0.30 = $92.40 |
| Workers CPU over 30M ms at $0.02 a million | $0 | 129M × 0.02 = $2.58 | 1,560M × 0.02 = $31.20 |
| Durable Object requests over 1M at $0.15 a million | 2.096M × 0.15 = $0.31 | 29.96M × 0.15 = $4.49 | 308.6M × 0.15 = $46.29 |
| duration over 400,000 GB-s at $12.50 a million | $0 | $0 | 1.535M × 12.50 = $19.19 |
| rows read over 25B at $0.001 a million | $0 | $0 | $0 |
| rows written over 50M at $1.00 a million | $0 | 38.2M × 1.00 = $38.20 | 832M × 1.00 = $832.00 |
| storage over 5 GB at $0.20 a GB | $0 | 45 × 0.20 = $9.00 | 495 × 0.20 = $99.00 |
| KV reads over 10M at $0.50 a million | $0 | 21.8M × 0.50 = $10.90 | 308M × 0.50 = $154.00 |
| KV writes over 1M at $5.00 a million | $0 | 0.8M × 5 = $4.00 | 17M × 5 = $85.00 |
| total a month | $5.31 | $80.71 | $1,364.08 |
| per 1,000 people | $5.31 | $8.07 | $13.64 |

Before the change the same table had $175.51 at 10,000 people and $2,366.16 at 100,000. Rows written are now 61 percent of the bill at 100,000 people, and rows read fit inside the included 25 billion.

## Limits per account

The limits below are enforced by the service and copied from service/src/limits.ts and core/src/model.ts. A test fails when this list and the code differ.

- 60 calls a minute
- 2,000 calls a day
- 500 stored items a day
- 20 connected agents
- 2,048 bytes an item
- 10,485,760 bytes a person
- 8,192 bytes of input a call
