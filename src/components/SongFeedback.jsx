import { useEffect, useState } from 'react'
import { Button, Drawer, DrawerBody, DrawerContent, DrawerHeader, Tooltip, useDisclosure } from '@heroui/react'
import { MessageCircle } from 'lucide-react'
import FeedbackForm from './FeedbackForm.jsx'

const hint = 'Если вы увидели проблему в аккордах или тексте, сообщите нам и мы все исправим'

export default function SongFeedback({ song, session, loading }) {
  const { isOpen, onOpen, onOpenChange } = useDisclosure()

  const [hintOpen, setHintOpen] = useState(true)

  useEffect(() => {
    const timer = window.setTimeout(() => setHintOpen(false), 5000)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <>
      <div className="fixed right-5 bottom-[calc(20px+env(safe-area-inset-bottom))] z-30 print:hidden [body:has(.site-song-player)_&]:bottom-[calc(84px+env(safe-area-inset-bottom))] [body:has(.site-song-player-expand[aria-expanded=true])_&]:bottom-[calc(190px+env(safe-area-inset-bottom))]">
        <Tooltip isOpen={hintOpen && !isOpen} onOpenChange={setHintOpen} content={hint} placement="top-end" className="max-w-72 p-3" isDisabled={isOpen}>
          <Button isIconOnly radius="full" color="primary" className="size-12 shadow-lg"
            aria-label="Сообщить об ошибке в песне" aria-haspopup="dialog" aria-expanded={isOpen} onPress={() => { setHintOpen(false); onOpen() }}>
            <MessageCircle size={24} aria-hidden="true" />
          </Button>
        </Tooltip>
      </div>
      <Drawer placement="right" isOpen={isOpen} onOpenChange={onOpenChange} scrollBehavior="inside">
        <DrawerContent>
          <DrawerHeader className="flex-col gap-1 pr-12">
            Обратная связь
            <span className="break-words text-sm font-normal text-default-500">{song.title}</span>
          </DrawerHeader>
          <DrawerBody className="gap-4 pb-8">
            <p className="text-sm text-default-600">{hint}</p>
            {isOpen && <FeedbackForm song={song} csrfToken={session?.csrfToken} loading={loading} />}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  )
}
