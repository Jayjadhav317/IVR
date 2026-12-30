export default function StatCard({ label, value, Icon, tone = 'blue' }) {
  return (
    <div className="stat-card">
      <span className={`stat-card__icon stat-card__icon--${tone}`}><Icon size={22} /></span>
      <div>
        <p className="stat-card__label">{label}</p>
        <p className="stat-card__value">{value == null ? '–' : value.toLocaleString()}</p>
      </div>
    </div>
  );
}
