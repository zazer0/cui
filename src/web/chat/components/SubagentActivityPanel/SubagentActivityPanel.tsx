import React, { useMemo } from 'react';
import {
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  ChevronRight,
  ChevronDown,
  Zap,
  MessageSquare,
  Timer,
  FileText
} from 'lucide-react';
import { cn } from '@/web/chat/lib/utils';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@/web/chat/components/ui/collapsible';
import { Button } from '@/web/chat/components/ui/button';
import type { SubagentActivity } from '@/services/subagent-activity-parser';

interface SubagentActivityPanelProps {
  activity: SubagentActivity;
  isExpanded?: boolean;
  onToggle?: () => void;
}

/**
 * Formats a duration in milliseconds to a human-readable string
 */
function formatDuration(startTime: string, endTime?: string): string {
  const start = new Date(startTime).getTime();
  const end = endTime ? new Date(endTime).getTime() : Date.now();
  const durationMs = end - start;

  if (durationMs < 1000) {
    return `${durationMs}ms`;
  } else if (durationMs < 60000) {
    const seconds = Math.floor(durationMs / 1000);
    const ms = durationMs % 1000;
    return ms > 0 ? `${seconds}.${Math.floor(ms / 100)}s` : `${seconds}s`;
  } else {
    const minutes = Math.floor(durationMs / 60000);
    const seconds = Math.floor((durationMs % 60000) / 1000);
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }
}

/**
 * Formats an ISO timestamp to a relative time string
 */
function formatRelativeTime(timestamp: string): string {
  const now = Date.now();
  const then = new Date(timestamp).getTime();
  const diff = now - then;

  if (diff < 60000) {
    return 'just now';
  } else if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000);
    return `${minutes}m ago`;
  } else if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    return `${hours}h ago`;
  } else {
    const days = Math.floor(diff / 86400000);
    return `${days}d ago`;
  }
}

/**
 * Gets the status icon component based on activity status
 */
function getStatusIcon(status: SubagentActivity['status']) {
  switch (status) {
    case 'pending':
      return <Clock size={16} className="text-muted-foreground" />;
    case 'running':
      return <Loader2 size={16} className="text-blue-500 animate-spin" />;
    case 'completed':
      return <CheckCircle size={16} className="text-green-500" />;
    case 'error':
      return <XCircle size={16} className="text-red-500" />;
    default:
      return <Clock size={16} className="text-muted-foreground" />;
  }
}

/**
 * Gets the status text label
 */
function getStatusLabel(status: SubagentActivity['status']): string {
  switch (status) {
    case 'pending':
      return 'Pending';
    case 'running':
      return 'Running';
    case 'completed':
      return 'Completed';
    case 'error':
      return 'Failed';
    default:
      return 'Unknown';
  }
}

export function SubagentActivityPanel({
  activity,
  isExpanded = false,
  onToggle
}: SubagentActivityPanelProps) {
  const [isOpen, setIsOpen] = React.useState(isExpanded);

  React.useEffect(() => {
    setIsOpen(isExpanded);
  }, [isExpanded]);

  const handleToggle = () => {
    const newState = !isOpen;
    setIsOpen(newState);
    onToggle?.();
  };

  const hasChildMessages = activity.childMessages && activity.childMessages.length > 0;
  const hasOutput = activity.output && activity.output.trim().length > 0;
  const hasDetails = hasChildMessages || hasOutput || activity.input;

  // Calculate duration if activity is completed or errored
  const duration = useMemo(() => {
    if (activity.endTime || activity.status === 'completed' || activity.status === 'error') {
      return formatDuration(activity.startTime, activity.endTime);
    }
    return null;
  }, [activity.startTime, activity.endTime, activity.status]);

  const statusColor = useMemo(() => {
    switch (activity.status) {
      case 'pending':
        return 'bg-muted/50';
      case 'running':
        return 'bg-blue-500/10 border-blue-500/20';
      case 'completed':
        return 'bg-green-500/10 border-green-500/20';
      case 'error':
        return 'bg-red-500/10 border-red-500/20';
      default:
        return 'bg-muted/50';
    }
  }, [activity.status]);

  return (
    <div className={cn(
      "rounded-xl border transition-all duration-200",
      statusColor,
      activity.status === 'running' && "animate-pulse-subtle"
    )}>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleToggle}
            className="w-full justify-start p-4 h-auto hover:bg-transparent"
          >
            <div className="flex items-start gap-3 w-full">
              {/* Chevron indicator */}
              <div className="mt-0.5">
                {hasDetails && (
                  isOpen ? (
                    <ChevronDown size={16} className="text-muted-foreground" />
                  ) : (
                    <ChevronRight size={16} className="text-muted-foreground" />
                  )
                )}
              </div>

              {/* Status icon */}
              <div className="mt-0.5 flex-shrink-0">
                {getStatusIcon(activity.status)}
              </div>

              {/* Main content */}
              <div className="flex-1 text-left">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    {/* Task description */}
                    <div className="font-medium text-sm text-foreground">
                      {activity.description}
                    </div>

                    {/* Metadata row */}
                    <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                      {/* Tool name */}
                      <div className="flex items-center gap-1">
                        <Zap size={12} />
                        <span>{activity.toolName}</span>
                      </div>

                      {/* Status */}
                      <div className="flex items-center gap-1">
                        <span>{getStatusLabel(activity.status)}</span>
                      </div>

                      {/* Duration or start time */}
                      {duration ? (
                        <div className="flex items-center gap-1">
                          <Timer size={12} />
                          <span>{duration}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <Clock size={12} />
                          <span>{formatRelativeTime(activity.startTime)}</span>
                        </div>
                      )}

                      {/* Child messages count */}
                      {hasChildMessages && (
                        <div className="flex items-center gap-1">
                          <MessageSquare size={12} />
                          <span>{activity.childMessages.length}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Button>
        </CollapsibleTrigger>

        {hasDetails && (
          <CollapsibleContent className="px-4 pb-4">
            <div className="ml-12 space-y-3">
              {/* Input parameters */}
              {activity.input && (
                <div className="space-y-1">
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Input Parameters
                  </div>
                  <div className="bg-background/50 rounded-lg p-3 text-xs font-mono overflow-x-auto">
                    <pre className="whitespace-pre-wrap break-words">
                      {typeof activity.input === 'string'
                        ? activity.input
                        : JSON.stringify(activity.input, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {/* Child messages */}
              {hasChildMessages && (
                <div className="space-y-1">
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Delegation Messages
                  </div>
                  <div className="space-y-2">
                    {activity.childMessages.map((msg, idx) => (
                      <div key={idx} className="flex gap-2">
                        <div className={cn(
                          "flex-shrink-0 w-16 text-xs font-medium",
                          msg.type === 'user' ? "text-blue-500" : "text-green-500"
                        )}>
                          {msg.type === 'user' ? 'User' : 'Assistant'}
                        </div>
                        <div className="flex-1 bg-background/50 rounded-lg p-2 text-sm">
                          <div className="whitespace-pre-wrap break-words">
                            {msg.content}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {formatRelativeTime(msg.timestamp)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Output/Result */}
              {hasOutput && (
                <div className="space-y-1">
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                    <FileText size={12} />
                    Output
                  </div>
                  <div className="bg-background/50 rounded-lg p-3 text-sm">
                    <pre className="whitespace-pre-wrap break-words">
                      {activity.output}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </CollapsibleContent>
        )}
      </Collapsible>
    </div>
  );
}

interface SubagentActivityListProps {
  activities: SubagentActivity[];
  expandedIds?: Set<string>;
  onToggle?: (id: string) => void;
}

/**
 * Component to render a list of subagent activities
 */
export function SubagentActivityList({
  activities,
  expandedIds = new Set(),
  onToggle
}: SubagentActivityListProps) {
  if (!activities || activities.length === 0) {
    return (
      <div className="text-sm text-muted-foreground text-center py-4">
        No subagent activities
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {activities.map((activity) => (
        <SubagentActivityPanel
          key={activity.toolUseId}
          activity={activity}
          isExpanded={expandedIds.has(activity.toolUseId)}
          onToggle={() => onToggle?.(activity.toolUseId)}
        />
      ))}
    </div>
  );
}

/**
 * Helper function to group activities by status
 */
export function groupActivitiesByStatus(activities: SubagentActivity[]): {
  pending: SubagentActivity[];
  running: SubagentActivity[];
  completed: SubagentActivity[];
  error: SubagentActivity[];
} {
  return activities.reduce((acc, activity) => {
    acc[activity.status].push(activity);
    return acc;
  }, {
    pending: [] as SubagentActivity[],
    running: [] as SubagentActivity[],
    completed: [] as SubagentActivity[],
    error: [] as SubagentActivity[]
  });
}

/**
 * Helper function to calculate aggregate statistics
 */
export function getActivityStatistics(activities: SubagentActivity[]) {
  const grouped = groupActivitiesByStatus(activities);

  const totalDuration = activities
    .filter(a => a.endTime)
    .reduce((sum, a) => {
      const duration = new Date(a.endTime!).getTime() - new Date(a.startTime).getTime();
      return sum + duration;
    }, 0);

  return {
    total: activities.length,
    pending: grouped.pending.length,
    running: grouped.running.length,
    completed: grouped.completed.length,
    error: grouped.error.length,
    totalDuration,
    averageDuration: grouped.completed.length > 0
      ? totalDuration / grouped.completed.length
      : 0
  };
}