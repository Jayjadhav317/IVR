import { useEffect, useRef } from 'react';
import { CloseIcon } from '../../assets/icons/index.jsx';
import { useApi } from '../../hooks/useApi.js';
import { endpoints } from '../../services/api.js';
import { formatCallDate, formatCallTime } from '../../utils/format.js';
import Message from '../common/Message.jsx';
import AudioPlayer from './AudioPlayer.jsx';
import DownloadButton from './DownloadButton.jsx';

export default function RecordingDialog({ call, onClose }) {
  const dialogRef = useRef(null);
  const { data, error, retry } = useApi(endpoints.callRecording(call._id));

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={dialogRef} className="recording-dialog" aria-labelledby="recording-title" onCancel={onClose}>
      <div className="recording-dialog__header">
        <div>
          <h2 id="recording-title">{call.callerNumber}</h2>
          <p>{formatCallDate(call.callDate)}, {formatCallTime(call.callTime)}</p>
        </div>
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      {data ? (
        <>
          <AudioPlayer recording={data.data} />
          <DownloadButton recording={data.data} />
        </>
      ) : (
        <Message error={error} onRetry={retry}>Loading recording…</Message>
      )}
    </dialog>
  );
}
