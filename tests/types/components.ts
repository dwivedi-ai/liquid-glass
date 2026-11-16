import {
  createPlayer, createSegmented, createToggle, createDismissibleList, createCountdown,
  type PlayerController, type CountdownController,
} from '@ankit/liquid-glass/components';
import { icon } from '@ankit/liquid-glass/icons';

const root = document.createElement('div');
const player: PlayerController = createPlayer(root, {
  tracks: [{ id: 'a', title: 'A', artist: 'B', src: '/a.mp3', art: '/a.png' }],
  onError(error) { console.error(error.message); },
});
player.play().then((started: boolean) => started || player.pause());
const segmented = createSegmented(root, { onChange(value: string) { void value; } });
segmented.select(segmented.value);
const toggle = createToggle(document.createElement('button'), { onChange(pressed: boolean) { void pressed; } });
toggle.set(!toggle.pressed);
const list = createDismissibleList(root, { onDismiss(id: string, element: HTMLElement) { void id; void element; } });
void list.dismiss(root);
const countdown: CountdownController = createCountdown(root, { duration: 60, onComplete() {} });
countdown.start(); countdown.pause(); countdown.reset(30);
const remaining: number = countdown.remaining;
const svg: string = icon('play');
void remaining; void svg;
[player, segmented, toggle, list, countdown].forEach(item => item.destroy());

// @ts-expect-error a player needs tracks
createPlayer(root, {});
