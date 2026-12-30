import { DownloadIcon } from '../../assets/icons/index.jsx';
import { recordingDownloadUrl } from '../../services/api.js';

export default function DownloadButton({ recording }) {
  return (
    <a
      className="button"
      href={recordingDownloadUrl(recording._id)}
      download={recording.fileName}
      aria-label={`Download recording from ${recording.callerNumber}`}
    >
      <DownloadIcon size={16} />
      Download
    </a>
  );
}
