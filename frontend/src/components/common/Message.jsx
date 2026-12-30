/** Loading, empty and error states shown in place of content. */
export default function Message({ error, onRetry, children }) {
  return (
    <div className={`message ${error ? 'message--error' : ''}`} role={error ? 'alert' : 'status'}>
      <p>{error || children}</p>
      {error && onRetry && (
        <button type="button" className="button" onClick={onRetry}>Try again</button>
      )}
    </div>
  );
}
