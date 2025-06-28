# ask-me-mcp-shared

Shared TypeScript types for Ask-Me MCP server and client communication.

## Installation

```bash
npm install ask-me-mcp-shared
```

## Usage

```typescript
import { 
  HumanRequest, 
  HumanResponse,
  MultipleChoiceQuestion,
  QueuedRequest 
} from 'ask-me-mcp-shared';
```

## Available Types

- `HumanRequest` - Base request from MCP client to human
- `HumanResponse` - Base response structure
- `MultipleChoiceResponse` - Response for multiple choice questions
- `HypothesisChallengeResponse` - Response for hypothesis evaluations
- `ChooseNextResponse` - Response for workflow decisions
- `QueuedRequest` - Request with status tracking
- `MessageType` - Server message type enum
- `ServerMessage` - Server-to-client message wrapper

## License

MIT
