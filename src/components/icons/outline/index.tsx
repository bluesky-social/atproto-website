import { PaperAirplaneIcon } from '../PaperAirplaneIcon'
import { UserIcon } from '../UserIcon'
import { AcademicCapIcon } from './AcademicCapIcon'
import { BookIcon } from './BookIcon'
import { BriefcaseIcon } from './BriefcaseIcon'
import { ChartBarIcon } from './ChartBarIcon'
import { CloudIcon } from './CloudIcon'
import { CubeIcon } from './CubeIcon'
import { DatabaseIcon } from './DatabaseIcon'
import { DocumentTextIcon } from './DocumentTextIcon'
import { FlagIcon } from './FlagIcon'
import { HomeIcon } from './HomeIcon'
import { KeyIcon } from './KeyIcon'
import { MediaIcon } from './MediaIcon'
import { NewspaperIcon } from './NewspaperIcon'
import { PuzzlePieceIcon } from './PuzzlePieceIcon'
import { QuestionIcon } from './QuestionIcon'
import { RectangleGroupIcon } from './RectangleGroupIcon'
import { SparklesIcon } from './SparklesIcon'
import { StreamIcon } from './StreamIcon'
import { UserGroupIcon } from './UserGroupIcon'
import { WindowIcon } from './WindowIcon'

export type OutlineIconEnum =
  | 'academic-cap'
  | 'book'
  | 'briefcase'
  | 'chart-bar'
  | 'cloud'
  | 'cube'
  | 'database'
  | 'document-text'
  | 'flag'
  | 'home'
  | 'key'
  | 'media'
  | 'paper-airplane'
  | 'puzzle-piece'
  | 'rectangle-group'
  | 'question'
  | 'sparkles'
  | 'stream'
  | 'user'
  | 'user-group'
  | 'window'

export function Icon(
  props: React.ComponentPropsWithoutRef<'svg'> & { icon: OutlineIconEnum },
) {
  if (props.icon === 'academic-cap') {
    return <AcademicCapIcon {...props} />
  }
  if (props.icon === 'book') {
    return <BookIcon {...props} />
  }
  if (props.icon === 'briefcase') {
    return <BriefcaseIcon {...props} />
  }
  if (props.icon === 'chart-bar') {
    return <ChartBarIcon {...props} />
  }
  if (props.icon === 'cloud') {
    return <CloudIcon {...props} />
  }
  if (props.icon === 'cube') {
    return <CubeIcon {...props} />
  }
  if (props.icon === 'database') {
    return <DatabaseIcon {...props} />
  }
  if (props.icon === 'document-text') {
    return <DocumentTextIcon {...props} />
  }
  if (props.icon === 'flag') {
    return <FlagIcon {...props} />
  }
  if (props.icon === 'home') {
    return <HomeIcon {...props} />
  }
  if (props.icon === 'key') {
    return <KeyIcon {...props} />
  }
  if (props.icon === 'media') {
    return <MediaIcon {...props} />
  }
  if (props.icon === 'paper-airplane') {
    return <PaperAirplaneIcon {...props} />
  }
  if (props.icon === 'puzzle-piece') {
    return <PuzzlePieceIcon {...props} />
  }
  if (props.icon === 'rectangle-group') {
    return <RectangleGroupIcon {...props} />
  }
  if (props.icon === 'question') {
    return <QuestionIcon {...props} />
  }
  if (props.icon === 'sparkles') {
    return <SparklesIcon {...props} />
  }
  if (props.icon === 'stream') {
    return <StreamIcon {...props} />
  }
  if (props.icon === 'user') {
    return <UserIcon {...props} />
  }
  if (props.icon === 'user-group') {
    return <UserGroupIcon {...props} />
  }
  if (props.icon === 'window') {
    return <WindowIcon {...props} />
  }
  return <></>
}
