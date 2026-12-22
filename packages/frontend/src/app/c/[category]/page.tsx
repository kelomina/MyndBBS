import { CommunityFeed } from '../../../components/layout/CommunityFeed'

export const dynamic = 'force-dynamic'

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params
  return <CommunityFeed kind="category" category={decodeURIComponent(category)} />
}
