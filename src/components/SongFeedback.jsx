import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, Drawer, DrawerBody, DrawerContent, DrawerHeader, Tooltip, useDisclosure } from '@heroui/react'
import { MessageCircle } from 'lucide-react'
import FeedbackForm from './FeedbackForm.jsx'

const hint = 'Если вы увидели проблему в аккордах или тексте, сообщите нам и мы все исправим'

export default function SongFeedback({ song, session, loading }) {
  const { isOpen, onOpen, onClose, onOpenChange } = useDisclosure()

  const [container, setContainer] = useState(null)
  const [notice, setNotice] = useState('intro')
  const thanking = notice === 'thanks'

  useEffect(() => {
    if (notice !== 'intro' && notice !== 'thanks') return
    const timer = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(timer)
  }, [notice])

  function handleSent() {
    onClose()
    setNotice('thanks')
  }

  const feedbackButton = (
    <div ref={setContainer} className="fixed left-0 right-0 flex justify-end pr-5 pointer-events-none bottom-[calc(20px+env(safe-area-inset-bottom))] z-30 print:hidden [body:has(.site-song-player)_&]:bottom-[calc(84px+env(safe-area-inset-bottom))] [body:has(.site-song-player-expand[aria-expanded=true])_&]:bottom-[calc(190px+env(safe-area-inset-bottom))]">
      <Tooltip
        portalContainer={container ?? undefined}
        isOpen={Boolean(container && notice) && !isOpen}
        onOpenChange={open => {
          if (!thanking) setNotice(open ? 'hover' : null)
        }}
        content={thanking ? <span role="status">Спасибо за обратную связь!</span> : hint}
        placement={thanking ? 'left' : 'top-end'}
        className="max-w-72 p-3"
        isDisabled={isOpen}
      >
        <Button isIconOnly radius="full" color="primary" className="size-12 shadow-lg pointer-events-auto"
          aria-label="Сообщить об ошибке в песне" aria-haspopup="dialog" aria-expanded={isOpen} onPress={() => { setNotice(null); onOpen() }}>
          <MessageCircle size={24} aria-hidden="true" />
        </Button>
      </Tooltip>
    </div>
  )

  return (
    <>
      {typeof document === 'undefined' ? feedbackButton : createPortal(feedbackButton, document.body)}
      <Drawer placement="right" isOpen={isOpen} onOpenChange={onOpenChange} scrollBehavior="inside">
        <DrawerContent>
          <DrawerHeader className="flex-col gap-1 pr-12">
            Обратная связь
            <span className="break-words text-sm font-normal text-default-500">{song.title}</span>
          </DrawerHeader>
          <DrawerBody className="gap-4 pb-8">
            <p className="text-sm text-default-600">{hint}</p>
            {isOpen && <FeedbackForm onSent={handleSent} song={song} csrfToken={session?.csrfToken} loading={loading} />}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  )
}
