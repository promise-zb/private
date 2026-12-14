import type { ReactNode } from 'react'
import './modal.css'

interface ModalProps {
  contentText: ReactNode
  title: ReactNode
  successFn?: () => void
  cancelFn?: () => void
  width?: number
  confirmText?: string
  cancelText?: string
}

export default function Modal(props: ModalProps) {
  const {
    contentText,
    successFn,
    cancelFn,
    title,
    width = 420,
    cancelText = '取消',
    confirmText = '确定',
  } = props

  return (
    <div className="map-modal-mask" onClick={cancelFn}>
      <div className="map-modal" style={{ width }} onClick={(event) => event.stopPropagation()}>
        <div className="map-modal-title">{title}</div>
        <div className="map-modal-body">{contentText}</div>
        <div className="map-modal-footer">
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
