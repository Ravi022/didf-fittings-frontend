import { mt } from '@/lib/api';
import styles from './WelcomeBanner.module.css';

type Props = {
  name: string;
  awaitingMT: number | null;
  readyMT: number | null;
};

const bolts = Array.from({ length: 8 }, (_, index) => {
  const angle = (index * Math.PI) / 4;
  return { x: 84 * Math.cos(angle), y: 84 * Math.sin(angle) };
});

const dateFormat = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});

export default function WelcomeBanner({ name, awaitingMT, readyMT }: Props) {
  return (
    <section className={styles.banner} aria-labelledby="overview-welcome">
      <svg className={styles.flange} width="240" height="240" viewBox="-120 -120 240 240" aria-hidden="true">
        <circle r="110" strokeWidth="2" />
        <circle r="84" strokeDasharray="14 4 3 4" />
        <circle r="56" strokeWidth="2" />
        <circle r="40" strokeWidth="2" />
        <path d="M-120 0H120M0 -120V120" strokeDasharray="18 4 3 4" opacity="0.6" />
        {bolts.map(({ x, y }) => (
          <circle className={styles.bolt} key={`${x},${y}`} cx={x} cy={y} r="10" strokeWidth="2" />
        ))}
      </svg>
      <div className={styles.body}>
        <p className={styles.context}>Fittings &amp; Flange Plant, {dateFormat.format(new Date())}</p>
        <h2 className={styles.greeting} id="overview-welcome">Welcome back, {name}</h2>
        <ul className={styles.figures}>
          <li className={styles.awaiting}>{mt(awaitingMT)} MT awaiting inspection</li>
          <li className={styles.ready}>{mt(readyMT)} MT ready to dispatch</li>
        </ul>
      </div>
    </section>
  );
}
