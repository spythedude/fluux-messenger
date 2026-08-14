import { useChatActive, useRoomOccupants, type PresenceStatus, type PresenceShow } from '@fluux/sdk'
import { useConnectionStore } from '@fluux/sdk/react'
import { Avatar } from './Avatar'
import { UserInfoPopover } from './conversation/UserInfoPopover'

function mapShowToStatus(show?: PresenceShow): PresenceStatus {
  if (!show) return 'online'
  switch (show) {
    case 'chat': return 'online'
    case 'away': return 'away'
    case 'xa': return 'away'
    case 'dnd': return 'dnd'
    default: return 'online'
  }
}

export function MemberList() {
  // useChatActive subscribes only to the active conversation, not the full conversation
  // list / typingStates / drafts that useChat() pulls in. MemberList is always mounted
  // in ChatLayout, so over-subscription here re-renders the right sidebar on every
  // chat store update during sync.
  const { activeConversation } = useChatActive()
  const connectionStatus = useConnectionStore((s) => s.status)
  const forceOffline = connectionStatus !== 'online'
  const occupantsMap = useRoomOccupants(activeConversation?.id || '')

  // Only show for group chats
  if (!activeConversation || activeConversation.type !== 'groupchat') return null

  const occupants = Array.from(occupantsMap.values())
  const sortedOccupants = occupants.sort((a, b) => a.nick.localeCompare(b.nick))

  // For MUC occupants, they are online unless forceOffline is true (since they are in the room)
  // Their specific online state (away, dnd) depends on `show`
  const online = sortedOccupants.filter(() => !forceOffline)
  const offline = sortedOccupants.filter(() => forceOffline)

  return (
    <aside className="w-60 bg-fluux-sidebar border-l border-fluux-bg overflow-y-auto hidden lg:block">
      <div className="p-4">
        {online.length > 0 && (
          <MemberGroup
            title={`Online — ${online.length}`}
            members={online.map(c => ({
              jid: c.jid || c.nick,
              name: c.nick,
              presence: mapShowToStatus(c.show),
              status: undefined,
              avatar: c.avatar,
            }))}
          />
        )}

        {offline.length > 0 && (
          <MemberGroup
            title={`Offline — ${offline.length}`}
            members={offline.map(c => ({
              jid: c.jid || c.nick,
              name: c.nick,
              presence: 'offline',
              status: undefined,
              avatar: c.avatar,
            }))}
          />
        )}
      </div>
    </aside>
  )
}

interface Member {
  jid: string
  name: string
  presence: PresenceStatus
  status?: string
  avatar?: string
}

function MemberGroup({ title, members }: { title: string; members: Member[] }) {
  return (
    <div className="mb-6">
      <h3 className="text-xs font-semibold text-fluux-muted uppercase mb-2">
        {title}
      </h3>
      <div className="space-y-1">
        {members.map((member) => (
          <MemberItem key={member.jid} member={member} />
        ))}
      </div>
    </div>
  )
}

function MemberItem({ member }: { member: Member }) {
  return (
    <div className="flex items-center gap-3 px-2 py-1 rounded hover:bg-fluux-hover cursor-pointer">
      {/* Avatar */}
      <Avatar
        identifier={member.jid}
        name={member.name}
        avatarUrl={member.avatar}
        size="sm"
        presence={member.presence}
        presenceBorderColor="border-fluux-sidebar"
      />

      {/* Info */}
      <div className="flex-1 min-w-0">
        <UserInfoPopover jid={member.jid}>
          <p className="text-sm font-medium text-fluux-text truncate">
            {member.name}
          </p>
        </UserInfoPopover>
        {member.status && (
          <p className="text-xs text-fluux-muted truncate">
            {member.status}
          </p>
        )}
      </div>
    </div>
  )
}
