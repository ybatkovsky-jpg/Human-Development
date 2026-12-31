import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { Button, Card, Logo } from '../components/ui';

export function NotFoundPage() {
  return (
    <div style={{ maxWidth: 620, margin: '0 auto', padding: '44px 18px 70px' }}>
      <Link to="/" className="link-reset"><Logo /></Link>
      <Card style={{ marginTop: 32, textAlign: 'center' }}>
        <span className="state-icon" style={{ margin: '0 auto 14px', width: 52, height: 52 }}><Compass size={26} /></span>
        <div className="eyebrow">404</div>
        <h1 className="page-title" style={{ fontSize: '1.8rem' }}>Такой страницы нет</h1>
        <p className="page-lead" style={{ margin: '0 auto 20px' }}>Возможно, ссылка устарела или раздел ещё не создан. Вернитесь на главную — там есть все основные пути.</p>
        <Link to="/" className="btn btn-primary"><ArrowLeft size={16} /> На главную</Link>
      </Card>
    </div>
  );
}
