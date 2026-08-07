/**
 * Indexer.
 *
 * The query runs protocol-first, not agent-first. We do NOT iterate 245k
 * registry rows asking "what did this one do?" — we index the DeFi protocols
 * we already need for metrics, then intersect their sender set with registered
 * agent operators. That collapses 245k to low hundreds with a SQL join.
 */
export {};
