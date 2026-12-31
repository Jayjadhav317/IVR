import { Link } from 'react-router-dom';
import {
  MicIcon,
  PhoneAnsweredIcon,
  PhoneIcon,
  PhoneMissedIcon,
} from '../assets/icons/index.jsx';
import Message from '../components/common/Message.jsx';
import StatCard from '../components/common/StatCard.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { useApi } from '../hooks/useApi.js';
import { endpoints } from '../services/api.js';
import '../styles/dashboard.css';
import { REFRESH_MS } from '../utils/constants.js';
import { formatCallDate, formatCallTime, formatDuration } from '../utils/format.js';

export default function Dashboard() {
  const stats = useApi(endpoints.stats(), { refreshMs: REFRESH_MS });
  const recent = useApi(endpoints.recentCalls(), { refreshMs: REFRESH_MS });
  const calls = recent.data?.data;

  return (
    <>
      {stats.error ? (
        <Message error={stats.error} onRetry={stats.retry} />
      ) : (
        <section className="stat-grid" aria-label="Call totals">
          <StatCard label="Total Calls" value={stats.data?.totalCalls} Icon={PhoneIcon} />
          <StatCard label="Total Answered Calls" value={stats.data?.answeredCalls} Icon={PhoneAnsweredIcon} tone="green" />
          <StatCard label="Total Missed Calls" value={stats.data?.missedCalls} Icon={PhoneMissedIcon} tone="red" />
          <StatCard label="Total Recordings" value={stats.data?.totalRecordings} Icon={MicIcon} tone="navy" />
        </section>
      )}

      <section className="panel">
        <div className="panel__header">
          <h2>Recent Call Logs</h2>
          <Link to="/call-logs">View all</Link>
        </div>
        {!calls ? (
          <Message error={recent.error} onRetry={recent.retry}>Loading calls…</Message>
        ) : calls.length === 0 ? (
          <Message>No calls have been received yet.</Message>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Mobile Number</th>
                  <th scope="col">Date</th>
                  <th scope="col">Time</th>
                  <th scope="col">Status</th>
                  <th scope="col">Duration</th>
                </tr>
              </thead>
              <tbody>
                {calls.map((call) => (
                  <tr key={call._id}>
                    <td className="cell-number">{call.callerNumber}</td>
                    <td>{formatCallDate(call.callDate)}</td>
                    <td>{formatCallTime(call.callTime)}</td>
                    <td><StatusBadge status={call.status} /></td>
                    <td>{formatDuration(call.duration)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
