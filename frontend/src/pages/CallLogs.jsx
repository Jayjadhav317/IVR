import { useCallback, useState } from 'react';
import Message from '../components/common/Message.jsx';
import Pagination from '../components/common/Pagination.jsx';
import SearchBar from '../components/common/SearchBar.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import RecordingDialog from '../components/recordings/RecordingDialog.jsx';
import { useApi } from '../hooks/useApi.js';
import { endpoints } from '../services/api.js';
import '../styles/callLogs.css';
import '../styles/recordings.css';
import { REFRESH_MS } from '../utils/constants.js';
import { formatCallDate, formatCallTime, formatDuration } from '../utils/format.js';

const noFilters = { search: '', dateFrom: '', dateTo: '', status: '' };

const columns = [
  { label: 'Mobile Number', sortKey: 'callerNumber' },
  { label: 'Date', sortKey: 'callDate' },
  { label: 'Time', sortKey: 'callTime' },
  { label: 'Status', sortKey: 'status' },
  { label: 'Duration', sortKey: 'duration' },
  { label: 'Recording Available' },
  { label: 'View Recording' },
];

export default function CallLogs() {
  const [filters, setFilters] = useState(noFilters);
  const [sort, setSort] = useState({ sortBy: 'callDate', order: 'desc' });
  const [page, setPage] = useState(1);
  const [selectedCall, setSelectedCall] = useState(null);
  const { data, error, loading, retry } = useApi(
    endpoints.calls({ ...filters, ...sort, page }),
    { refreshMs: REFRESH_MS },
  );

  const updateFilter = useCallback((name, value) => {
    setFilters((prev) => ({ ...prev, [name]: value }));
    setPage(1);
  }, []);
  const handleSearch = useCallback((value) => updateFilter('search', value), [updateFilter]);

  function handleSort(sortBy) {
    setSort((prev) => ({
      sortBy,
      order: prev.sortBy === sortBy && prev.order === 'asc' ? 'desc' : 'asc',
    }));
    setPage(1);
  }

  const filtered = Object.values(filters).some(Boolean);

  return (
    <>
      <section className="filters" aria-label="Filters">
        <SearchBar value={filters.search} onSearch={handleSearch} />
        <label>
          From
          <input
            type="date"
            value={filters.dateFrom}
            max={filters.dateTo || undefined}
            onChange={(e) => updateFilter('dateFrom', e.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={filters.dateTo}
            min={filters.dateFrom || undefined}
            onChange={(e) => updateFilter('dateTo', e.target.value)}
          />
        </label>
        <label>
          Status
          <select value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
            <option value="">All</option>
            <option>Answered</option>
            <option>Missed</option>
            <option>Failed</option>
          </select>
        </label>
        <button
          type="button"
          className="button"
          disabled={!filtered}
          onClick={() => {
            setFilters(noFilters);
            setPage(1);
          }}
        >
          Clear
        </button>
      </section>

      <section className="panel" aria-busy={loading}>
        {!data ? (
          <Message error={error} onRetry={retry}>Loading calls…</Message>
        ) : data.data.length === 0 ? (
          <Message>{filtered ? 'No calls match these filters.' : 'No calls have been received yet.'}</Message>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {columns.map(({ label, sortKey }) => {
                    const active = sortKey && sort.sortBy === sortKey;
                    const direction = sort.order === 'asc' ? 'ascending' : 'descending';
                    return (
                      <th key={label} scope="col" aria-sort={active ? direction : undefined}>
                        {sortKey ? (
                          <button type="button" className="sort-button" onClick={() => handleSort(sortKey)}>
                            {label}
                            <span aria-hidden="true" className={active ? 'sort-button__active' : ''}>
                              {active ? (sort.order === 'asc' ? '▲' : '▼') : '↕'}
                            </span>
                          </button>
                        ) : (
                          label
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {data.data.map((call) => (
                  <tr key={call._id}>
                    <td className="cell-number">{call.callerNumber}</td>
                    <td>{formatCallDate(call.callDate)}</td>
                    <td>{formatCallTime(call.callTime)}</td>
                    <td><StatusBadge status={call.status} /></td>
                    <td>{formatDuration(call.duration)}</td>
                    <td>{call.recordingAvailable ? 'Yes' : 'No'}</td>
                    <td>
                      {call.recordingAvailable ? (
                        <button
                          type="button"
                          className="button"
                          aria-label={`View recording from ${call.callerNumber}`}
                          onClick={() => setSelectedCall(call)}
                        >
                          View
                        </button>
                      ) : (
                        <span className="muted">–</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination pagination={data.pagination} onPageChange={setPage} />}
      </section>

      {selectedCall && <RecordingDialog call={selectedCall} onClose={() => setSelectedCall(null)} />}
    </>
  );
}
