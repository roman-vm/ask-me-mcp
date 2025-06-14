# askme-shared CLAUDE.md

## Shared Types Overview

This library contains TypeScript interfaces used for MCP communication between the frontend and backend.

### Core Types

1. **HumanRequest**
   - Represents a request from MCP client to human
   - Contains: id, sessionId, question, optional context, timestamp

2. **HumanResponse**  
   - Simple response structure with requestId and response text

3. **QueuedRequest**
   - Extends HumanRequest with status field
   - Status can be: 'pending' | 'active' | 'completed'

4. **SessionInfo**
   - Session metadata including id, createdAt, requestCount, activeRequest

5. **ServerMessage**
   - Generic wrapper for server-to-client messages via SSE
   - Type field uses MessageType enum
   - Data field contains the actual payload

6. **MessageType** enum
   - NEW_REQUEST: New human request added to queue
   - REQUEST_UPDATE: Status change for existing request
   - SESSION_UPDATE: Session metadata changed
   - ERROR: Error message from server

### Usage Pattern
- All types are exported from the library index
- Import as: `import { HumanRequest, HumanResponse } from '@ask-me-mcp/askme-shared'`
- Ensures type safety across client-server boundary
- No runtime code, only TypeScript interfaces