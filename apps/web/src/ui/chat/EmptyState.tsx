/** Responsibility: welcome / configuration-problem panel. No behavior. */
import type { AppError } from '../../contracts/chat';

export function EmptyState({
  agentName,
  error,
}: {
  agentName: string | null;
  error: AppError | null;
}) {
  if (error !== null) {
    return (
      <div className="empty" role="alert" data-testid="config-error">
        <h2>智能体配置有问题</h2>
        <p>{error.message}</p>
        <p className="empty__hint">
          编辑 <code>public/agents.json</code> 后刷新页面即可。
        </p>
      </div>
    );
  }
  return (
    <div className="empty" data-testid="welcome">
      <h2>{agentName ? `和「${agentName}」聊聊` : '开始对话'}</h2>
      <p>在下方输入问题，或在左侧新建、切换对话。</p>
    </div>
  );
}
