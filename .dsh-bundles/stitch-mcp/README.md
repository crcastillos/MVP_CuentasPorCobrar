# Stitch MCP connection

Connects the Google Stitch MCP server (`https://stitch.googleapis.com/mcp`) to DeepSeek Harness.

## Usage

The server is authenticated through the `X-Goog-Api-Key` header with the `STITCH_API_KEY` credential. Keep the key in the Harness credential store or the launch environment; do not store it in this bundle.

Once the server connects, its tools appear as `mcp__stitch__<tool>`. The Stitch tools can list and inspect projects and screens, generate new screens, and edit existing designs, so tool calls can change data in your Stitch account.

If the credential is unavailable, the server stays in `waiting-credentials` and registers no tools until `STITCH_API_KEY` is supplied.
