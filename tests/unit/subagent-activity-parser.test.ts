import { describe, it, expect } from 'vitest';
import { SubagentActivityParser } from '@/services/subagent-activity-parser';

describe('SubagentActivityParser', () => {
  let parser: SubagentActivityParser;

  beforeEach(() => {
    parser = new SubagentActivityParser();
  });

  describe('parseToolInvocation', () => {
    it('should parse Task tool invocation from assistant message', () => {
      const message = {
        role: 'assistant',
        content: [
          {
            type: 'text',
            text: 'I will help you with this task.'
          },
          {
            type: 'tool_use',
            id: 'tool_123',
            name: 'Task',
            input: {
              prompt: 'Search for all TypeScript files in the project'
            }
          }
        ]
      };

      const activity = parser.parseToolInvocation(message);

      expect(activity).not.toBeNull();
      expect(activity?.toolUseId).toBe('tool_123');
      expect(activity?.toolName).toBe('Task');
      expect(activity?.status).toBe('pending');
      expect(activity?.description).toBe('Search for all TypeScript files in the project');
      expect(activity?.childMessages).toEqual([]);
    });

    it('should return null for non-Task tools', () => {
      const message = {
        role: 'assistant',
        content: [
          {
            type: 'tool_use',
            id: 'tool_456',
            name: 'Read',
            input: {
              file_path: '/path/to/file.ts'
            }
          }
        ]
      };

      const activity = parser.parseToolInvocation(message);
      expect(activity).toBeNull();
    });

    it('should return null for messages without tool_use', () => {
      const message = {
        role: 'assistant',
        content: [
          {
            type: 'text',
            text: 'This is just a text message.'
          }
        ]
      };

      const activity = parser.parseToolInvocation(message);
      expect(activity).toBeNull();
    });
  });

  describe('updateActivityStatus', () => {
    it('should update activity status to completed with output', () => {
      const activity = {
        toolUseId: 'tool_123',
        toolName: 'Task',
        status: 'running' as const,
        description: 'Test task',
        startTime: '2024-01-01T12:00:00Z',
        childMessages: []
      };

      const updated = parser.updateActivityStatus(activity, 'completed', 'Task completed successfully');

      expect(updated.status).toBe('completed');
      expect(updated.output).toBe('Task completed successfully');
      expect(updated.endTime).toBeDefined();
    });

    it('should update activity status to error', () => {
      const activity = {
        toolUseId: 'tool_123',
        toolName: 'Task',
        status: 'running' as const,
        description: 'Test task',
        startTime: '2024-01-01T12:00:00Z',
        childMessages: []
      };

      const updated = parser.updateActivityStatus(activity, 'error', 'Task failed');

      expect(updated.status).toBe('error');
      expect(updated.output).toBe('Task failed');
      expect(updated.endTime).toBeDefined();
    });
  });

  describe('addChildMessage', () => {
    it('should add assistant child message to activity', () => {
      const activity = {
        toolUseId: 'tool_123',
        toolName: 'Task',
        status: 'running' as const,
        description: 'Test task',
        startTime: '2024-01-01T12:00:00Z',
        childMessages: []
      };

      const message = {
        role: 'assistant',
        content: 'Processing your request...'
      };

      const updated = parser.addChildMessage(activity, message);

      expect(updated.childMessages).toHaveLength(1);
      expect(updated.childMessages[0].type).toBe('assistant');
      expect(updated.childMessages[0].content).toBe('Processing your request...');
      expect(updated.childMessages[0].timestamp).toBeDefined();
    });

    it('should handle array content in messages', () => {
      const activity = {
        toolUseId: 'tool_123',
        toolName: 'Task',
        status: 'running' as const,
        description: 'Test task',
        startTime: '2024-01-01T12:00:00Z',
        childMessages: []
      };

      const message = {
        role: 'assistant',
        content: [
          { type: 'text', text: 'Found results' },
          { type: 'tool_use', name: 'Read', id: 'read_1' }
        ]
      };

      const updated = parser.addChildMessage(activity, message);

      expect(updated.childMessages).toHaveLength(1);
      expect(updated.childMessages[0].content).toBe('Found results [Tool: Read]');
    });
  });

  describe('extractTaskDescription', () => {
    it('should extract description from prompt field', () => {
      const input = { prompt: 'Search for TypeScript files' };
      const description = parser.extractTaskDescription(input);
      expect(description).toBe('Search for TypeScript files');
    });

    it('should extract description from task field', () => {
      const input = { task: 'Build the project' };
      const description = parser.extractTaskDescription(input);
      expect(description).toBe('Build the project');
    });

    it('should truncate long descriptions', () => {
      const longText = 'a'.repeat(150);
      const input = { prompt: longText };
      const description = parser.extractTaskDescription(input);
      expect(description).toHaveLength(100);
      expect(description.endsWith('...')).toBe(true);
    });

    it('should handle string input', () => {
      const input = 'Direct task description';
      const description = parser.extractTaskDescription(input);
      expect(description).toBe('Direct task description');
    });

    it('should provide fallback for unknown input format', () => {
      const input = { foo: 'bar', baz: 'qux' };
      const description = parser.extractTaskDescription(input);
      expect(description).toBe('bar');
    });
  });
});