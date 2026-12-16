![AI Gateway](https://img.shields.io/badge/AI_Gateway-WebLLM_+_Puter-8045C8?style=for-the-badge)

# Puter AI Gateway + Studio

Run a prompt in the browser or send it to a hosted model. This independent React and TypeScript project combines a reconstruction of the public Gateway page with an interactive chat studio. It is not an official Puter client.

[Open Studio](https://puter-ai-gateway-studio.vercel.app) · [Commands](../README.md#commands) · [Source](../src) · [MIT](../LICENSE)

## Choose your runtime

| | [WebLLM](../README.md#using-credit-free-local-ai) | [Puter SDK](../README.md#using-hosted-puter-ai) |
|---|---|---|
| Inference | On a compatible device | Hosted by a provider |
| First check | WebGPU support, memory and model download | Sign-in, model availability and credits |
| Cost | Local compute and bandwidth | Provider pricing and limits apply |

## Compare two runs

Try *“Summarize the following paragraph in exactly three bullets.”* Use the same public text in both runs. Record the model, time to first response and bullet count. Measure the first model download separately from later requests.

```sh
npm ci
npm run dev
```

Open the Vite URL. Run `npm test` for the test suite or `npm run build` for a production build. See the [full guide](../README.md) for persistence and troubleshooting. Do not send sensitive text to a hosted model.
