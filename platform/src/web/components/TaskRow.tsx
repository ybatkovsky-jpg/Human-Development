import { Link } from 'react-router-dom';
import { ChevronRight, Clock3, ListChecks } from 'lucide-react';
import { Badge, DirectionIcon, TaskStatusBadge, taskKindLabels } from './ui';
import type { Task } from '../lib/types';

export function TaskRow({ task, showDate = false }: { task: Task; showDate?: boolean }) {
  return (
    <Link
      to={`/app/tasks/${task.id}`}
      className="task-row"
      style={{ '--direction-color': task.direction.color } as React.CSSProperties}
    >
      <div className="task-row-top">
        <div className="grow">
          <div className="task-title">{task.title}</div>
          <div className="task-meta">
            <span className="cluster" style={{ gap: 5 }}>
              <span className="direction-icon" style={{ width: 22, height: 22, borderRadius: 7, padding: 0 }}>
                <DirectionIcon name={task.direction.icon} size={12} />
              </span>
              {task.direction.name}
            </span>
            <span className="cluster" style={{ gap: 4 }}><Clock3 size={13} /> {task.durationMin} мин</span>
            <span className="cluster" style={{ gap: 4 }}><ListChecks size={13} /> {taskKindLabels[task.kind]}</span>
            {showDate ? <span>{task.dueDate}</span> : null}
          </div>
        </div>
        <ChevronRight size={18} className="muted" aria-hidden="true" />
      </div>
      <div className="cluster" style={{ marginTop: 10 }}>
        <TaskStatusBadge status={task.status} />
        {task.status === 'partial' ? <span className="muted small">прогресс {task.progress}%</span> : null}
        {task.results[0]?.note ? <span className="muted small">· {task.results[0].note.slice(0, 100)}</span> : null}
      </div>
    </Link>
  );
}

export function TaskMiniRow({ task }: { task: Task }) {
  return (
    <Link to={`/app/tasks/${task.id}`} className="list-row link-reset" style={{ alignItems: 'center' }}>
      <span className="task-direction-dot" style={{ '--direction-color': task.direction.color } as React.CSSProperties} />
      <span className="grow"><strong style={{ fontSize: '.88rem' }}>{task.title}</strong><small className="muted" style={{ display: 'block' }}>{task.durationMin} мин · {taskKindLabels[task.kind]}</small></span>
      <Badge tone={task.status === 'completed' ? 'good' : task.status === 'scheduled' ? 'primary' : 'neutral'}>{task.status === 'completed' ? 'готово' : task.status === 'scheduled' ? 'план' : task.status}</Badge>
    </Link>
  );
}
