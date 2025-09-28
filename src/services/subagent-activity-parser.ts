/**
 * Service for parsing and tracking subagent delegations from Claude tool invocations
 */

/**
 * Represents a subagent delegation activity
 */
export interface SubagentActivity {
  /** Unique identifier for the tool invocation */
  toolUseId: string;

  /** Name of the tool being invoked */
  toolName: string;

  /** Current status of the delegation */
  status: 'pending' | 'running' | 'completed' | 'error';

  /** Human-readable description of what the delegation is doing */
  description: string;

  /** ISO timestamp when the delegation started */
  startTime: string;

  /** ISO timestamp when the delegation ended (if completed) */
  endTime?: string;

  /** Input parameters passed to the tool */
  input?: Record<string, any>;

  /** Output from the tool execution */
  output?: string;

  /** Messages exchanged during the delegation */
  childMessages: Array<{
    type: 'user' | 'assistant';
    content: string;
    timestamp: string;
  }>;
}

/**
 * Parser for extracting and tracking subagent activities from Claude messages
 */
export class SubagentActivityParser {
  /**
   * Parse a tool invocation from an assistant message
   * @param message The assistant message that may contain tool_use
   * @returns SubagentActivity if a Task tool is found, null otherwise
   */
  parseToolInvocation(message: any): SubagentActivity | null {
    // Check if message has tool_use content
    if (!message || message.role !== 'assistant' || !Array.isArray(message.content)) {
      return null;
    }

    // Find Task tool invocations in the message content
    for (const content of message.content) {
      if (content.type === 'tool_use' && content.name === 'Task') {
        const toolInput = typeof content.input === 'string'
          ? this.parseJsonSafely(content.input)
          : content.input;

        return {
          toolUseId: content.id || this.generateId(),
          toolName: content.name,
          status: 'pending',
          description: this.extractTaskDescription(toolInput),
          startTime: new Date().toISOString(),
          input: toolInput,
          childMessages: []
        };
      }
    }

    return null;
  }

  /**
   * Update the status of an existing activity
   * @param activity The activity to update
   * @param status New status
   * @param output Optional output from the tool execution
   * @returns Updated activity
   */
  updateActivityStatus(
    activity: SubagentActivity,
    status: 'pending' | 'running' | 'completed' | 'error',
    output?: string
  ): SubagentActivity {
    const updated = { ...activity, status };

    if (output !== undefined) {
      updated.output = output;
    }

    if (status === 'completed' || status === 'error') {
      updated.endTime = new Date().toISOString();
    }

    return updated;
  }

  /**
   * Add a child message to an activity's conversation thread
   * @param activity The activity to update
   * @param message The message to add
   * @returns Updated activity with the new message
   */
  addChildMessage(activity: SubagentActivity, message: any): SubagentActivity {
    const messageType = message.role === 'user' ? 'user' : 'assistant';
    const content = this.extractMessageContent(message);

    return {
      ...activity,
      childMessages: [
        ...activity.childMessages,
        {
          type: messageType,
          content: content,
          timestamp: new Date().toISOString()
        }
      ]
    };
  }

  /**
   * Extract a human-readable description from Task tool input
   * @param toolInput The input parameters passed to the Task tool
   * @returns A human-readable description of what the task is doing
   */
  extractTaskDescription(toolInput: any): string {
    if (!toolInput) {
      return 'Unknown task';
    }

    // Common patterns for Task tool input
    if (typeof toolInput === 'string') {
      // If input is a string, use the first line or truncate
      const firstLine = toolInput.split('\n')[0];
      return firstLine.length > 100
        ? firstLine.substring(0, 97) + '...'
        : firstLine;
    }

    // If input has a prompt or description field
    if (toolInput.prompt) {
      const prompt = String(toolInput.prompt);
      const firstLine = prompt.split('\n')[0];
      return firstLine.length > 100
        ? firstLine.substring(0, 97) + '...'
        : firstLine;
    }

    if (toolInput.description) {
      return String(toolInput.description);
    }

    if (toolInput.task) {
      return String(toolInput.task);
    }

    // Try to extract from instruction or command fields
    if (toolInput.instruction) {
      return String(toolInput.instruction);
    }

    if (toolInput.command) {
      return String(toolInput.command);
    }

    // If structured input, try to create a summary
    if (typeof toolInput === 'object') {
      const keys = Object.keys(toolInput);
      if (keys.length > 0) {
        const firstKey = keys[0];
        const value = toolInput[firstKey];
        if (typeof value === 'string' && value.length > 0) {
          const firstLine = value.split('\n')[0];
          return firstLine.length > 100
            ? firstLine.substring(0, 97) + '...'
            : firstLine;
        }
      }
      return `Task with ${keys.length} parameter${keys.length === 1 ? '' : 's'}`;
    }

    return 'Task delegation';
  }

  /**
   * Helper to safely parse JSON strings
   */
  private parseJsonSafely(jsonString: string): any {
    try {
      return JSON.parse(jsonString);
    } catch {
      return jsonString;
    }
  }

  /**
   * Helper to generate a unique ID if one is not provided
   */
  private generateId(): string {
    return `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Helper to extract content from various message formats
   */
  private extractMessageContent(message: any): string {
    if (!message) {
      return '';
    }

    // Handle string content
    if (typeof message.content === 'string') {
      return message.content;
    }

    // Handle array content (common in Claude messages)
    if (Array.isArray(message.content)) {
      return message.content
        .map((item: any) => {
          if (typeof item === 'string') {
            return item;
          }
          if (item.type === 'text' && item.text) {
            return item.text;
          }
          if (item.type === 'tool_use') {
            return `[Tool: ${item.name}]`;
          }
          if (item.type === 'tool_result') {
            return `[Tool Result: ${item.tool_use_id}]`;
          }
          return '';
        })
        .filter((text: string) => text.length > 0)
        .join(' ');
    }

    // Handle other message formats
    if (message.text) {
      return String(message.text);
    }

    if (message.message) {
      return String(message.message);
    }

    return JSON.stringify(message);
  }
}