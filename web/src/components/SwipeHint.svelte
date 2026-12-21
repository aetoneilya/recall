<script lang="ts">
  import type { SwipeDir } from '../lib/swipe.ts'

  // What letting go of the card now would do: a wash of its colour from the
  // edge the card leaves by, and a pill with its name (`note`: the interval)
  // that fills up to the point where it commits.
  let {
    dir,
    tone,
    name,
    note = '',
    pull,
    armed,
  }: { dir: SwipeDir; tone: 'again' | 'hard' | 'good' | 'easy'; name: string; note?: string; pull: number; armed: boolean } = $props()
</script>

<div class="wash {dir} {tone}" style="opacity: {pull * 0.6}"></div>
<div class="swipe-hint {dir} {tone}" class:armed style="opacity: {0.35 + pull * 0.65}; --pull: {pull}">
  <span class="what"><b>{name}</b> {note}</span>
  <span class="track"><span></span></span>
</div>

<style>
  .again {
    --c: var(--again);
    --cb: var(--again-bg);
  }
  .hard {
    --c: var(--hard);
    --cb: var(--hard-bg);
  }
  .good {
    --c: var(--good);
    --cb: var(--good-bg);
  }
  .easy {
    --c: var(--easy);
    --cb: var(--easy-bg);
  }
  .wash {
    position: absolute;
    inset: 0;
    border-radius: var(--radius);
    pointer-events: none;
    transition: opacity 120ms ease;
  }
  .wash.right {
    background: linear-gradient(to right, var(--cb), transparent 75%);
  }
  .wash.left {
    background: linear-gradient(to left, var(--cb), transparent 75%);
  }
  .wash.down {
    background: linear-gradient(to bottom, var(--cb), transparent 70%);
  }
  .wash.up {
    background: linear-gradient(to top, var(--cb), transparent 70%);
  }
  /* Over the card's corner buttons. */
  .swipe-hint {
    position: absolute;
    z-index: 3;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    padding: 8px 14px 9px;
    border-radius: var(--radius-btn);
    color: var(--c);
    background: var(--cb);
    border: 1px solid color-mix(in srgb, var(--c) 28%, transparent);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
    pointer-events: none;
    white-space: nowrap;
    transform: scale(calc(0.9 + var(--pull) * 0.1));
    transition: transform var(--t-fast) var(--ease-out);
  }
  .swipe-hint.armed {
    transform: scale(1.08);
  }
  .swipe-hint.right {
    top: 16px;
    left: 16px;
    transform-origin: left top;
  }
  .swipe-hint.left {
    top: 16px;
    right: 16px;
    transform-origin: right top;
  }
  .swipe-hint.down {
    top: 16px;
    left: 50%;
    translate: -50% 0;
    transform-origin: center top;
  }
  .swipe-hint.up {
    bottom: 16px;
    left: 50%;
    translate: -50% 0;
    transform-origin: center bottom;
  }
  .what {
    font-size: 14px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  .what b {
    font-size: 16px;
    font-weight: 650;
    margin-right: 4px;
  }
  /* Fills to the commit threshold. */
  .track {
    width: 100%;
    height: 3px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--c) 22%, transparent);
    overflow: hidden;
  }
  .track span {
    display: block;
    height: 100%;
    background: var(--c);
    transform-origin: left;
    transform: scaleX(var(--pull));
  }
</style>
