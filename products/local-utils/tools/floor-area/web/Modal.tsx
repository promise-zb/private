import type { ReactNode } from 'react'
import './modal.css'

interface ModalProps {
  contentText: ReactNode
  title: ReactNode
  successFn?: () => void
  cancelFn?: () => void
  confirmText?: string
  cancelText?: string
}

export default function Modal(props: ModalProps) {
  const {
    contentText,
    successFn,
    cancelFn,
    title,
    cancelText = '取消',
    confirmText = '确定',
  } = props

  return (
    <div className="floor-modal-mask" onClick={cancelFn}>
      <div className="floor-modal" onClick={(event) => event.stopPropagation()}>
        <div className="floor-modal-title">{title}</div>
        <div className="floor-modal-body">{contentText}</div>
        <div className="floor-modal-footer">
          <button type="button" onClick={cancelFn}>
            {cancelText}
          </button>
          <button type="button" onClick={successFn}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
