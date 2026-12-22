import { CommunityFeed } from '../../components/layout/CommunityFeed'

export const dynamic = 'force-dynamic'

export default function PopularPage() {
  return <CommunityFeed kind="popular" />
}
