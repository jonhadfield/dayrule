import { useNavigate } from '@tanstack/react-router'
import { ContextMenu } from 'radix-ui'
import type { ReactNode } from 'react'
import {
  Check,
  FolderPlus,
  Heading as HeadingIcon,
  Hourglass,
  ListTodo,
  Trash2,
} from 'lucide-react'
import {
  useAllEntities,
  useEntityStore,
  useListContext,
} from '../../app/context'
import { homeOf } from '../../domain/find'
import * as cmd from '../../store/commands'

const item =
  'flex cursor-default items-center gap-2 rounded-[6px] px-2 py-1.5 outline-none data-[highlighted]:bg-sidebar'

const menu =
  'z-50 min-w-[200px] rounded-[12px] border border-hairline bg-bg p-1 text-sm shadow-lg'

/**
 * Right-click menus for sidebar projects and areas (desktop). Actions match
 * the project ⋯ menu and area page buttons.
 */
export function ProjectMenu({
  projectId,
  children,
}: {
  projectId: string
  children: ReactNode
}) {
  const store = useEntityStore()
  const e = useAllEntities()
  const ctx = useListContext()
  const navigate = useNavigate()
  const project = e.projects[projectId]
  if (!project) return children

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className={menu}>
          <ContextMenu.Item
            className={item}
            onSelect={() => {
              store.run('New Heading', (d, env) =>
                cmd.createHeading(d, env, projectId, 'New Heading'),
              )
              void navigate({
                to: '/project/$projectId',
                params: { projectId },
              })
            }}
          >
            <HeadingIcon size={14} /> Add Heading
          </ContextMenu.Item>
          <ContextMenu.Item
            className={item}
            onSelect={() =>
              store.run(
                project.status === 'open'
                  ? 'Complete Project'
                  : 'Reopen Project',
                (d, env) =>
                  cmd.setStatus(
                    d,
                    env,
                    [projectId],
                    project.status === 'open' ? 'completed' : 'open',
                  ),
              )
            }
          >
            <Check size={14} />{' '}
            {project.status === 'open' ? 'Complete Project' : 'Reopen Project'}
          </ContextMenu.Item>
          <ContextMenu.Item
            className={item}
            onSelect={() =>
              store.run('Not now', (d, env) =>
                cmd.setWhen(d, env, [projectId], { kind: 'later' }),
              )
            }
          >
            <Hourglass size={14} /> Not now
          </ContextMenu.Item>
          <ContextMenu.Item
            className={item}
            onSelect={() => {
              const todo = store.run('Convert to To-Do', (d, env) =>
                cmd.convertProjectToTodo(d, env, projectId),
              )
              void navigate({
                to: homeOf(store.entities, todo, ctx).path,
              })
            }}
          >
            <ListTodo size={14} /> Convert to To-Do
          </ContextMenu.Item>
          <ContextMenu.Item
            className={`${item} text-deadline`}
            onSelect={() => {
              store.run('Trash Project', (d, env) =>
                cmd.trashItems(d, env, [projectId]),
              )
              void navigate({ to: '/' })
            }}
          >
            <Trash2 size={14} /> Move to Trash
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}

export function AreaMenu({
  areaId,
  children,
}: {
  areaId: string
  children: ReactNode
}) {
  const store = useEntityStore()
  const navigate = useNavigate()
  const e = useAllEntities()
  if (!e.areas[areaId]) return children

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className={menu}>
          <ContextMenu.Item
            className={item}
            onSelect={() => {
              const p = store.run('New Project', (d, env) =>
                cmd.createProject(d, env, { title: '', areaId }),
              )
              void navigate({
                to: '/project/$projectId',
                params: { projectId: p.id },
              })
            }}
          >
            <FolderPlus size={14} /> New Project
          </ContextMenu.Item>
          <ContextMenu.Item
            className={`${item} text-deadline`}
            onSelect={() => {
              store.run('Trash Area', (d, env) =>
                cmd.trashItems(d, env, [areaId]),
              )
              void navigate({ to: '/' })
            }}
          >
            <Trash2 size={14} /> Move to Trash
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
