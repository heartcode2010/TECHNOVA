import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Filter, Play, Video, Youtube } from 'lucide-react';
import type { VideoLesson } from '../data/learningMedia';

interface VideoLectureShelfProps {
  heading?: string;
  subtitle?: string;
  lessons: VideoLesson[];
  compact?: boolean;
}

const VALID_YT_ID = /^[A-Za-z0-9_-]{11}$/;

export const VideoLectureShelf: React.FC<VideoLectureShelfProps> = ({
  heading = 'Video Lectures & Walkthroughs',
  subtitle = 'Click any lesson to load the embedded player (privacy-safe, data-friendly click-to-play) or open on YouTube.',
  lessons,
  compact = false,
}) => {
  const [filterMode, setFilterMode] = useState<'topic' | 'channel'>('topic');
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [selectedId, setSelectedId] = useState<string>(lessons[0]?.id || '');
  const [playerActive, setPlayerActive] = useState(false);

  useEffect(() => {
    setActiveFilter('All');
    setSelectedId(lessons[0]?.id || '');
    setPlayerActive(false);
  }, [lessons]);

  const filterValues = useMemo(() => {
    const key = filterMode === 'topic' ? 'topicTag' : 'channel';
    const seen = new Set<string>();
    lessons.forEach((l) => {
      const val = l[key];
      if (val) seen.add(val);
    });
    return ['All', ...Array.from(seen)];
  }, [lessons, filterMode]);

  const hasMultipleChannels = useMemo(() => {
    return new Set(lessons.map((l) => l.channel)).size > 1;
  }, [lessons]);

  const hasMultipleTopics = useMemo(() => {
    return new Set(lessons.map((l) => l.topicTag)).size > 1;
  }, [lessons]);

  const showFilterBar = lessons.length >= 4 && (hasMultipleTopics || hasMultipleChannels);

  const visibleLessons = useMemo(() => {
    if (activeFilter === 'All') return lessons;
    return lessons.filter((l) =>
      filterMode === 'topic' ? l.topicTag === activeFilter : l.channel === activeFilter
    );
  }, [lessons, activeFilter, filterMode]);

  useEffect(() => {
    if (!visibleLessons.length) return;
    if (!visibleLessons.some((l) => l.id === selectedId)) {
      setSelectedId(visibleLessons[0].id);
      setPlayerActive(false);
    }
  }, [visibleLessons, selectedId]);

  if (!lessons.length) return null;

  const embeddedCount = lessons.filter((l) => l.youtubeId && VALID_YT_ID.test(l.youtubeId)).length;
  const active = visibleLessons.find((l) => l.id === selectedId) || visibleLessons[0] || lessons[0];
  const hasEmbed = Boolean(active?.youtubeId && VALID_YT_ID.test(active.youtubeId));
  const watchUrl = hasEmbed
    ? `https://www.youtube.com/watch?v=${active.youtubeId}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(active.searchQuery)}`;
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(active.searchQuery)}`;

  return (
    <div className={`rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] ${compact ? 'p-4' : 'p-5'} space-y-4`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-heading text-base font-bold flex flex-wrap items-center gap-2">
            <Video size={16} className="text-[#059669] dark:text-[#10B981]" />
            <span>{heading}</span>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#059669] dark:text-[#10B981] bg-[#ECFDF5] dark:bg-[#10B981]/10 border border-[#059669]/25 dark:border-[#10B981]/25 rounded-md px-1.5 py-0.5">
              {embeddedCount} embedded · {lessons.length} total
            </span>
          </h3>
          {subtitle && <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">{subtitle}</p>}
        </div>
        <a
          href={searchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-[11px] font-semibold hover:border-[#059669]/50"
        >
          <Youtube size={13} className="text-[#EF4444]" />
          <span>More on YouTube</span>
          <ExternalLink size={11} />
        </a>
      </div>

      {/* Active Player / Click-to-Load Preview */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#090B0E]">
        {hasEmbed && playerActive ? (
          <div className="relative aspect-video w-full">
            <iframe
              key={active.youtubeId}
              src={`https://www.youtube-nocookie.com/embed/${active.youtubeId}?rel=0&modestbranding=1&autoplay=1`}
              title={active.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="absolute inset-0 h-full w-full"
            />
          </div>
        ) : (
          <div className="relative aspect-video w-full flex flex-col items-center justify-center p-5 text-center text-[#F8FAFC] bg-gradient-to-br from-[#0F172A] via-[#090B0E] to-[#062218]">
            {hasEmbed && (
              <img
                src={`https://i.ytimg.com/vi/${active.youtubeId}/hqdefault.jpg`}
                alt={active.title}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover opacity-35"
              />
            )}
            <div className="relative z-10 max-w-md space-y-3">
              <div className="inline-flex flex-wrap items-center justify-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#34D399]">
                <span>{active.topicTag}</span>
                <span>·</span>
                <span>{active.channel}</span>
                <span>·</span>
                <span>{active.duration}</span>
              </div>
              <div className="font-heading text-base sm:text-lg font-bold leading-snug">{active.title}</div>
              <p className="text-[11px] sm:text-xs text-[#CBD5E1] leading-relaxed">{active.summary}</p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {hasEmbed ? (
                  <button
                    type="button"
                    onClick={() => setPlayerActive(true)}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#10B981] px-5 text-xs font-bold text-[#06150E] cursor-pointer hover:bg-[#34D399] transition-colors"
                  >
                    <Play size={14} fill="currentColor" />
                    <span>Play Lecture</span>
                  </button>
                ) : (
                  <a
                    href={watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#10B981] px-5 text-xs font-bold text-[#06150E] hover:bg-[#34D399] transition-colors"
                  >
                    <Play size={14} fill="currentColor" />
                    <span>Browse Video Lectures</span>
                    <ExternalLink size={12} />
                  </a>
                )}
                {hasEmbed && (
                  <a
                    href={watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/25 bg-black/40 px-4 text-xs font-semibold text-white hover:border-[#10B981]"
                  >
                    <span>Open on YouTube</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Topic / Channel Filter Bar */}
      {showFilterBar && (
        <div className="space-y-2 border-t border-[#E2E8F0] dark:border-[#1E252E] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
              <Filter size={11} className="text-[#059669] dark:text-[#10B981]" />
              <span>Filter by</span>
              <span className="text-[#0F172A] dark:text-[#F8FAFC] font-semibold">
                {visibleLessons.length}/{lessons.length}
              </span>
            </div>
            {hasMultipleTopics && hasMultipleChannels && (
              <div className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-0.5 text-[10px] font-mono">
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('topic');
                    setActiveFilter('All');
                  }}
                  className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                    filterMode === 'topic'
                      ? 'bg-[#059669] text-white dark:bg-[#10B981] dark:text-[#06150E] font-bold'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  Topic
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('channel');
                    setActiveFilter('All');
                  }}
                  className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                    filterMode === 'channel'
                      ? 'bg-[#059669] text-white dark:bg-[#10B981] dark:text-[#06150E] font-bold'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  Channel
                </button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filterValues.map((val) => {
              const isAct = activeFilter === val;
              return (
                <button
                  key={`${filterMode}-${val}`}
                  type="button"
                  onClick={() => setActiveFilter(val)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                    isAct
                      ? 'border-[#059669] dark:border-[#10B981] bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                      : 'border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] text-[#475569] dark:text-[#CBD5E1] hover:border-[#059669]/50'
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Playlist Selector */}
      {visibleLessons.length > 1 && (
        <div className={`grid gap-2 sm:grid-cols-2 ${visibleLessons.length > 6 ? 'max-h-[400px] overflow-y-auto pr-1' : ''}`}>
          {visibleLessons.map((item) => {
            const isSel = item.id === active.id;
            const itemEmbed = Boolean(item.youtubeId && VALID_YT_ID.test(item.youtubeId));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedId(item.id);
                  setPlayerActive(itemEmbed);
                }}
                className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                  isSel
                    ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5]/70 dark:bg-[#10B981]/10'
                    : 'border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] hover:border-[#059669]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#059669] dark:text-[#10B981]">
                  <span className="truncate">{item.topicTag}</span>
                  <span className="shrink-0 text-[#64748B] dark:text-[#94A3B8]">{item.duration}</span>
                </div>
                <div className="text-xs font-semibold mt-1 leading-snug line-clamp-2">{item.title}</div>
                <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 flex items-center gap-1">
                  {itemEmbed ? <Play size={10} /> : <ExternalLink size={10} />}
                  <span className="truncate">{item.channel}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default VideoLectureShelf;
