import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Bot,
  CalendarCheck,
  Compass,
  DatabaseZap,
  Layers3,
  LockKeyhole,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Workflow,
} from 'lucide-react';
import { Button, DirectionIcon, Logo } from '../components/ui';
import { useAuth } from '../lib/auth';

const previewDirections = [
  { id: 'physical', name: 'Физическое', color: '#22c55e', icon: 'Activity', short: 'движение и восстановление' },
  { id: 'intellectual', name: 'Интеллектуальное', color: '#60a5fa', icon: 'Brain', short: 'учиться и понимать' },
  { id: 'psychological', name: 'Психологическое', color: '#a78bfa', icon: 'HeartPulse', short: 'внимание и саморегуляция' },
  { id: 'moral', name: 'Нравственное', color: '#2dd4bf', icon: 'Scale', short: 'обязательства и последствия' },
  { id: 'social', name: 'Социальное', color: '#f59e0b', icon: 'Users', short: 'слушать и сотрудничать' },
  { id: 'creative', name: 'Творческое', color: '#f472b6', icon: 'Palette', short: 'создавать и осмыслять' },
  { id: 'practical', name: 'Практическое', color: '#818cf8', icon: 'Briefcase', short: 'навыки и проекты' },
];

const features = [
  {
    icon: Compass,
    title: 'Семь направлений в одном контуре',
    text: 'Физика, интеллект, психология, нравственность, социальное, творческое и практическое развитие. Без общего «рейтинга личности».',
  },
  {
    icon: Workflow,
    title: 'Программа, которая учитывает бюджет',
    text: 'Пользователь выбирает доступное время и приоритеты. Программа распределяет практики по дням и не увеличивает нагрузку автоматически.',
  },
  {
    icon: CalendarCheck,
    title: 'Задания и реальные результаты',
    text: 'Ежедневные, периодические, разовые, дополнительные и проектные задания. Отметка выполнения, частичный результат, перенос, пропуск и повтор.',
  },
  {
    icon: BarChart3,
    title: 'Аналитика в родных единицах',
    text: 'Сон, усталость, самооценка, выполнение плана и другие показатели — отдельно. Система не складывает несовместимые шкалы в один индекс.',
  },
  {
    icon: Sparkles,
    title: 'AI с объяснением и правом отказа',
    text: 'Помощник анализирует только ваши данные, отделяет факты от интерпретаций и предлагает, но не меняет программу сам. Провайдер выбирается в окружении.',
  },
  {
    icon: ShieldCheck,
    title: 'Данные под вашим контролем',
    text: 'Экспорт профиля, задач, измерений и истории доступен в настройках. Удаление аккаунта удаляет личные данные; исследовательское ядро остаётся отдельным.',
  },
];

export function LandingPage() {
  const { me } = useAuth();
  const navigate = useNavigate();
  const primaryTo = me ? '/app' : '/login';

  return (
    <div className="landing-page">
      <header className="landing-header">
        <Link to="/" className="link-reset"><Logo /></Link>
        <nav className="landing-nav" aria-label="Навигация по стартовой странице">
          <a href="#how">Как это работает</a>
          <a href="#directions">Направления</a>
          <a href="#principles">Принципы</a>
          <Link to="/privacy">Данные</Link>
          <Button variant="primary" size="sm" className="landing-nav-cta" onClick={() => navigate(primaryTo)}>
            {me ? 'Открыть приложение' : 'Начать'} <ArrowRight size={15} />
          </Button>
        </nav>
      </header>

      <main>
        <section className="landing-hero">
          <div className="hero-copy">
            <div className="eyebrow">HUMAN DEVELOPMENT 2.0 · рабочая платформа</div>
            <h1 className="hero-title">Семь направлений.<br /><em>Один живой цикл.</em></h1>
            <p className="hero-text">
              Не ещё один список мотивации. Личный контур развития: цели, посильная программа, конкретные задания, честные измерения и корректировка на основе ваших данных.
            </p>
            <div className="hero-actions">
              <Button variant="primary" size="lg" onClick={() => navigate(primaryTo)}>
                {me ? 'Продолжить развитие' : 'Собрать первый цикл'} <ArrowRight size={18} />
              </Button>
              <a className="btn btn-ghost btn-lg" href="#how">Как это работает</a>
            </div>
            <p className="hero-note">
              Практики проекта имеют экспериментальный статус D. Платформа не является медицинской рекомендацией, диагностикой или психотерапией. Вы можете пропустить задание, изменить цель или остановиться.
            </p>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="constellation">
              <div className="constellation-core">
                <strong>2.0</strong>
                <span>план · замер · корректировка</span>
              </div>
              {previewDirections.map((direction) => (
                <span className="constellation-node" key={direction.id} style={{ '--node-color': direction.color } as React.CSSProperties}>
                  <span className="dot" /> {direction.name}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section" id="how">
          <div className="landing-section-head">
            <div className="eyebrow">Не «прокачка», а проверяемый цикл</div>
            <h2>Сначала понять, потом делать. Потом посмотреть, что получилось.</h2>
            <p>HUMAN DEVELOPMENT 2.0 связывает первичное обследование, персональную программу, ежедневные действия и контрольные точки в один прозрачный процесс.</p>
          </div>
          <div className="feature-grid">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <article className="card feature-card" key={feature.title}>
                  <span className="feature-icon"><Icon size={19} /></span>
                  <h3>{feature.title}</h3>
                  <p>{feature.text}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="landing-section" id="directions">
          <div className="landing-section-head">
            <div className="eyebrow">Семь направлений</div>
            <h2>Развитие — не только физика и интеллект.</h2>
            <p>В каждом направлении есть профиль, цели, показатели, упражнения, испытания и история. Приоритеты задаёте вы; остальные направления остаются доступны.</p>
          </div>
          <div className="landing-directions">
            {previewDirections.map((direction) => (
              <article className="landing-direction" key={direction.id} style={{ '--direction-color': direction.color } as React.CSSProperties}>
                <span className="direction-icon"><DirectionIcon name={direction.icon} size={18} /></span>
                <strong>{direction.name}</strong>
                <small>{direction.short}</small>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section" id="principles">
          <div className="page-grid-wide">
            <article className="card">
              <div className="cluster" style={{ marginBottom: 14 }}><Target size={19} /><strong>Цель платформы</strong></div>
              <h2 style={{ fontSize: '1.55rem', marginBottom: 10 }}>Расширение способностей и самостоятельности — без обещаний чуда.</h2>
              <p className="muted">
                Мы различаем конкретный навык, перенос в жизнь и общее самочувствие. Дозы практик не выдаются за доказанный оптимум, а каталог сохраняет происхождение и статус каждой позиции.
              </p>
              <div className="divider" />
              <div className="cluster">
                <span className="badge badge-neutral"><DatabaseZap size={13} /> 40 исходных упражнений</span>
                <span className="badge badge-neutral"><Layers3 size={13} /> 30 метрик</span>
                <span className="badge badge-neutral"><BookOpenCheck size={13} /> источники и ограничения</span>
              </div>
            </article>
            <article className="card">
              <div className="cluster" style={{ marginBottom: 14 }}><LockKeyhole size={19} /><strong>Границы и безопасность</strong></div>
              <ul className="bulleted">
                <li>Это не медицинская рекомендация и не замена врачу или психотерапевту.</li>
                <li>AI-ответы — интерпретации, а не приказы; их можно отклонить.</li>
                <li>Никаких лишений сна, еды и воды, экстремальных нагрузок, боли и унижения.</li>
                <li>Задания можно перенести, упростить, пропустить или остановить.</li>
                <li>Результат зависит от практики и условий; «рост интеллекта» не гарантируется.</li>
              </ul>
              <div className="callout callout-warn" style={{ marginTop: 16 }}>
                <strong>Исследовательский статус.</strong> Дозы и комплекс программ имеют статус D; независимая научная приёмка не заявляется. Результат HD-17.17C относится к классификатору скрининга, а не к эффективности платформы.
              </div>
            </article>
          </div>
        </section>

        <section className="landing-section">
          <div className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
            <div style={{ maxWidth: 700 }}>
              <div className="eyebrow">Начните с честной точки</div>
              <h2 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.3rem)', marginBottom: 8 }}>Не нужно быть готовым. Нужно выбрать посильный первый шаг.</h2>
              <p className="muted">Первичное обследование занимает несколько минут. На его основе появится программа с заданиями и понятными контрольными точками.</p>
            </div>
            <Button variant="primary" size="lg" onClick={() => navigate(primaryTo)}>Начать <ArrowRight size={18} /></Button>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <span>HUMAN DEVELOPMENT 2.0 · личный контур развития</span>
        <div className="cluster">
          <Link to="/privacy">Как обрабатываются данные</Link>
          <a href="https://github.com/ybatkovsky-jpg/Human-Development" target="_blank" rel="noopener noreferrer">Исследовательский проект ↗</a>
          <span>Не медицинская рекомендация</span>
        </div>
      </footer>
    </div>
  );
}
