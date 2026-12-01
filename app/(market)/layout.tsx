import type { ReactNode } from 'react';
import { MarketShell } from '@/components/market-shell';
import './market.css';

const repositoryName = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? '';
const repositoryOwner = process.env.GITHUB_REPOSITORY?.split('/')[0] ?? '';
const isProject = process.env.GITHUB_ACTIONS === 'true' && Boolean(repositoryName) && repositoryName.toLowerCase() !== (repositoryOwner.toLowerCase() + '.github.io');
const avatar = (isProject ? '/' + repositoryName : '') + '/lamorimpromos-avatar.png';

export default function MarketLayout({ children }: { children: ReactNode }) {
  return <MarketShell avatar={avatar}>{children}</MarketShell>;
}
