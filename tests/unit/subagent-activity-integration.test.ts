import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ClaudeProcessManager } from '@/services/claude-process-manager';
import { ClaudeHistoryReader } from '@/services/claude-history-reader';
import { ConversationStatusManager } from '@/services/conversation-status-manager';
import { EventEmitter } from 'events';

describe('Subagent Activity Integration', () => {
  let processManager: ClaudeProcessManager;
  let historyReader: ClaudeHistoryReader;
  let statusManager: ConversationStatusManager;
  let eventCapture: any[] = [];

  beforeEach(() => {
    // Set up mocked dependencies
    historyReader = new ClaudeHistoryReader();
    statusManager = new ConversationStatusManager();

    // Create process manager with mocked Claude path
    processManager = new ClaudeProcessManager(
      historyReader,
      statusManager,
      '/usr/bin/echo', // Use echo as mock Claude executable
      {}
    );

    // Capture emitted events
    eventCapture = [];
    processManager.on('subagent-activity', (event) => {
      eventCapture.push(event);
    });
  });

  afterEach(() => {
    processManager.removeAllListeners();
  });

  describe('Subagent Activity Events', () => {
    it('should emit subagent activity event when Task tool is invoked', () => {
      const streamingId = 'test-stream-123';

      // Simulate an assistant message with Task tool invocation
      const assistantMessage = {
        type: 'assistant',
        session_id: 'session-123',
        message: {
          role: 'assistant',
          content: [
            {
              type: 'text',
              text: 'I will search for files now.'
            },
            {
              type: 'tool_use',
              id: 'task_001',
              name: 'Task',
              input: {
                prompt: 'Find all TypeScript configuration files'
              }
            }
          ]
        }
      };

      // Trigger the message handler
      processManager['handleClaudeMessage'](streamingId, assistantMessage);

      // Verify activity event was emitted
      expect(eventCapture).toHaveLength(1);
      expect(eventCapture[0].streamingId).toBe(streamingId);
      expect(eventCapture[0].activity.type).toBe('subagent_activity');
      expect(eventCapture[0].activity.activity.toolUseId).toBe('task_001');
      expect(eventCapture[0].activity.activity.toolName).toBe('Task');
      expect(eventCapture[0].activity.activity.status).toBe('pending');
      expect(eventCapture[0].activity.activity.description).toBe('Find all TypeScript configuration files');
    });

    it('should update activity status when child messages are received', () => {
      const streamingId = 'test-stream-123';

      // First, create an activity
      const assistantMessage = {
        type: 'assistant',
        session_id: 'session-123',
        message: {
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: 'task_002',
              name: 'Task',
              input: { prompt: 'Analyze code structure' }
            }
          ]
        }
      };

      processManager['handleClaudeMessage'](streamingId, assistantMessage);

      // Clear initial event
      eventCapture = [];

      // Send a child message with parent_tool_use_id
      const childMessage = {
        type: 'assistant',
        session_id: 'session-123',
        parent_tool_use_id: 'task_002',
        message: {
          role: 'assistant',
          content: [
            {
              type: 'text',
              text: 'Analyzing the codebase structure...'
            }
          ]
        }
      };

      processManager['handleClaudeMessage'](streamingId, childMessage);

      // Verify activity was updated
      expect(eventCapture).toHaveLength(2); // Status update + child message
      const lastEvent = eventCapture[eventCapture.length - 1];
      expect(lastEvent.activity.activity.status).toBe('running');
      expect(lastEvent.activity.activity.childMessages).toHaveLength(1);
      expect(lastEvent.activity.activity.childMessages[0].content).toContain('Analyzing the codebase structure');
    });

    it('should mark activity as completed when tool_result is received', () => {
      const streamingId = 'test-stream-123';

      // First, create an activity
      const assistantMessage = {
        type: 'assistant',
        session_id: 'session-123',
        message: {
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: 'task_003',
              name: 'Task',
              input: { prompt: 'Run tests' }
            }
          ]
        }
      };

      processManager['handleClaudeMessage'](streamingId, assistantMessage);

      // Clear initial event
      eventCapture = [];

      // Send a tool_result in a user message
      const resultMessage = {
        type: 'user',
        session_id: 'session-123',
        message: {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: 'task_003',
              content: 'All tests passed successfully!'
            }
          ]
        }
      };

      processManager['handleClaudeMessage'](streamingId, resultMessage);

      // Verify activity was marked as completed
      expect(eventCapture).toHaveLength(1);
      const completionEvent = eventCapture[0];
      expect(completionEvent.activity.activity.status).toBe('completed');
      expect(completionEvent.activity.activity.output).toBe('All tests passed successfully!');
      expect(completionEvent.activity.activity.endTime).toBeDefined();
    });

    it('should not emit events for non-Task tools', () => {
      const streamingId = 'test-stream-123';

      // Send an assistant message with a different tool
      const assistantMessage = {
        type: 'assistant',
        session_id: 'session-123',
        message: {
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: 'read_001',
              name: 'Read',
              input: { file_path: '/path/to/file.ts' }
            }
          ]
        }
      };

      processManager['handleClaudeMessage'](streamingId, assistantMessage);

      // Verify no subagent activity event was emitted
      expect(eventCapture).toHaveLength(0);
    });

    it('should handle error results', () => {
      const streamingId = 'test-stream-123';

      // Create an activity
      const assistantMessage = {
        type: 'assistant',
        session_id: 'session-123',
        message: {
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: 'task_004',
              name: 'Task',
              input: { prompt: 'Deploy to production' }
            }
          ]
        }
      };

      processManager['handleClaudeMessage'](streamingId, assistantMessage);
      eventCapture = [];

      // Send an error result
      const errorMessage = {
        type: 'user',
        session_id: 'session-123',
        message: {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: 'task_004',
              is_error: true,
              content: 'Deployment failed: Insufficient permissions'
            }
          ]
        }
      };

      processManager['handleClaudeMessage'](streamingId, errorMessage);

      // Verify activity was marked as error
      expect(eventCapture).toHaveLength(1);
      const errorEvent = eventCapture[0];
      expect(errorEvent.activity.activity.status).toBe('error');
      expect(errorEvent.activity.activity.output).toContain('Deployment failed');
    });

    it('should clean up activities when process closes', () => {
      const streamingId = 'test-stream-123';

      // Create an activity
      const assistantMessage = {
        type: 'assistant',
        session_id: 'session-123',
        message: {
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: 'task_005',
              name: 'Task',
              input: { prompt: 'Long running task' }
            }
          ]
        }
      };

      processManager['handleClaudeMessage'](streamingId, assistantMessage);

      // Verify activity is stored
      const activityKey = `${streamingId}:task_005`;
      expect(processManager['activeSubagentActivities'].has(activityKey)).toBe(true);

      // Simulate process close
      processManager['handleProcessClose'](streamingId, 0);

      // Verify activity was cleaned up
      expect(processManager['activeSubagentActivities'].has(activityKey)).toBe(false);
    });
  });
});