'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AddTaskModal } from '@/components/modals/add-task-modal'
import { OriginButton } from '@/components/ui/origin-button'
import { Plus } from 'lucide-react'

interface TeamMember {
  id: string
  full_name: string
  role: string
  department: string
  position?: string | null
}

interface Position {
  id: string
  name: string
  color: string
  access_level: number
  order_index: number
}

interface QuickAddTaskProps {
  companyId: string
  currentUserId: string
  teamMembers: TeamMember[]
  positions?: Position[]
}

export function QuickAddTask({ companyId, currentUserId, teamMembers, positions = [] }: QuickAddTaskProps) {
  const router = useRouter()
  const [showModal, setShowModal] = useState(false)

  return (
    <>
      <OriginButton
        onClick={() => setShowModal(true)}
        className="hidden lg:flex px-4 h-9 rounded-xl text-sm font-medium"
      >
        <Plus className="h-4 w-4" /> New Task
      </OriginButton>

      {/* Mobile FAB */}
      <button
        onClick={() => setShowModal(true)}
        className="lg:hidden fixed bottom-24 right-4 z-20 flex items-center justify-center h-14 w-14 rounded-full bg-accent text-white shadow-xl shadow-accent/30 hover:bg-accent-hover active:scale-95 transition-all"
      >
        <Plus className="h-6 w-6" />
      </button>

      {showModal && (
        <AddTaskModal
          companyId={companyId}
          currentUserId={currentUserId}
          teamMembers={teamMembers}
          positions={positions}
          onClose={() => setShowModal(false)}
          onSuccess={() => router.refresh()}
        />
      )}
    </>
  )
}
