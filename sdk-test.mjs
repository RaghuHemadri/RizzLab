// Starts the actual bundled Copilot runtime, directed only at a loopback
// model double. No external account, GitHub token or inference charge.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { catalogReady, isolated, requestText, sessionOptions } from './copilot.mjs'
import { coach } from './coach.mjs'
test('the real Copilot SDK delivers structured coaching via a loopback model double', async (t) => {
  let entered = 0,
    tools,
    modelInput
  const fixture = {
    response: 'Try a clear invitation.',
    tip: 'Offer a choice of days.',
    example: 'Coffee Friday or Sunday?',
  }
  const model = createServer(async (req, res) => {
    let text = ''
    for await (const chunk of req) text += chunk
    if (!req.url.endsWith('chat/completions')) {
      res.writeHead(404)
      res.end()
      return
    }
    const body = JSON.parse(text)
    entered++
    tools = body.tools
    modelInput = JSON.stringify(body.messages)
    const content = JSON.stringify(fixture)
    const header = { id: 'mock-local', created: 1760000000, model: 'local-chat' }
    if (body.stream) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      for (const [delta, finish_reason] of [
        [{ role: 'assistant', content }, null],
        [{}, 'stop'],
      ]) {
        res.write(
          'data: ' +
            JSON.stringify({
              ...header,
              object: 'chat.completion.chunk',
              choices: [{ index: 0, delta, finish_reason }],
            }) +
            '\n\n',
        )
      }
      res.end('data: [DONE]\n\n')
    } else {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          ...header,
          object: 'chat.completion',
          choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
        }),
      )
    }
  })
  model.listen(0, '127.0.0.1')
  await once(model, 'listening')
  t.after(() => {
    model.closeAllConnections()
    model.close()
  })
  const key = 'MOCK_CREDENTIAL_FOR_TESTING_ONLY'
  const generate = (prompt, token, instructions) =>
    isolated(async (client, dir) => {
      assert.match((await client.ping('rizzlab')).message, /rizzlab/)
      const opts = sessionOptions(dir, token, instructions)
      assert.equal(opts.github.token, key)
      assert.equal(opts.permissions.onRequest().kind, 'reject')
      opts.github = { telemetryEnabled: false, capi: { enabled: false } }
      opts.inference = {
        providers: [
          {
            name: 'mock',
            type: 'openai',
            baseUrl: 'http://127.0.0.1:' + model.address().port + '/v1',
            wireApi: 'completions',
            apiKey: 'local-test',
          },
        ],
        models: [
          {
            id: 'local-chat',
            provider: 'mock',
            name: 'local-chat',
            maxPromptTokens: 10000,
            maxContextWindowTokens: 16384,
            maxOutputTokens: 2048,
          },
        ],
      }
      opts.model = 'mock/local-chat'
      assert.equal(await catalogReady(client, opts), true)
      return requestText(client, opts, prompt)
    })
  const actual = await coach(
    { kind: 'coach', message: 'How do I invite someone for coffee?' },
    key,
    generate,
  )
  assert.deepEqual(actual, fixture)
  assert.ok(!tools?.length)
  assert.ok(!modelInput.includes(key))
  assert.match(modelInput, /invite someone for coffee/)
  assert.equal(entered, 1)
})
