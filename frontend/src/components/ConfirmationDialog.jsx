import Modal from './Modal.jsx';

export default function ConfirmationDialog({ open, title = 'Are you sure?', message, confirmLabel = 'Confirm', tone = 'danger', pending, onConfirm, onCancel, children }) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={pending}>Cancel</button>
          <button type="button" className={tone === 'danger' ? 'btn-danger' : 'btn-primary'} onClick={onConfirm} disabled={pending}>
            {pending ? 'Working...' : confirmLabel}
          </button>
        </>
      }
    >
      {message && <p className="text-sm text-slate-600">{message}</p>}
      {children}
    </Modal>
  );
}
