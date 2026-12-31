import { useCallback, useState } from 'react';
import Message from '../components/common/Message.jsx';
import Pagination from '../components/common/Pagination.jsx';
import SearchBar from '../components/common/SearchBar.jsx';
import AudioPlayer from '../components/recordings/AudioPlayer.jsx';
import DownloadButton from '../components/recordings/DownloadButton.jsx';
import { useApi } from '../hooks/useApi.js';
import { endpoints } from '../services/api.js';
import '../styles/recordings.css';
import { REFRESH_MS } from '../utils/constants.js';
import { formatDate, formatDuration, formatTime } from '../utils/format.js';

export default function CallRecordings() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, loading, retry } = useApi(
    endpoints.recordings({ search, page }),
    { refreshMs: REFRESH_MS },
  );

  const handleSearch = useCallback((value) => {
    setSearch(value);
    setPage(1);
  }, []);

  return (
    <>
      <section className="filters" aria-label="Filters">
        <SearchBar value={search} onSearch={handleSearch} />
      </section>

      <section className="panel" aria-busy={loading}>
        {!data ? (
          <Message error={error} onRetry={retry}>Loading recordings…</Message>
        ) : data.data.length === 0 ? (
          <Message>{search ? 'No recordings match this number.' : 'No recordings are available yet.'}</Message>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Mobile Number</th>
                  <th scope="col">Date</th>
                  <th scope="col">Time</th>
                  <th scope="col">Duration</th>
                  <th scope="col">Listen</th>
                  <th scope="col">Download</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((recording) => (
                  <tr key={recording._id}>
                    <td className="cell-number">{recording.callerNumber}</td>
                    <td>{formatDate(recording.recordingDate)}</td>
                    <td>{formatTime(recording.recordingDate)}</td>
                    <td>{formatDuration(recording.duration)}</td>
                    <td><AudioPlayer recording={recording} /></td>
                    <td><DownloadButton recording={recording} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination pagination={data.pagination} onPageChange={setPage} />}
      </section>
    </>
  );
}
