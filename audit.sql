-- Independently reconstruct the aligned 5-minute mean from raw quote mids.
-- quote table: release_id, asset, session, seconds, mid. Only -5 and +300 are needed.
-- vintage table: release_id, family, as_of, consensus_at, first_print, consensus,
-- revised_at, revision. Result uses no revision field.
WITH move AS (
 SELECT f.release_id, f.asset, f.session,
   CASE f.asset WHEN 'yield2y' THEN f.mid - b.mid ELSE (f.mid/b.mid - 1)*10000 END AS change
 FROM quote f
 JOIN quote b USING (release_id,asset,session)
 WHERE f.seconds=300 AND b.seconds=-5
), matched AS (
 SELECT release_id, asset, MAX(CASE WHEN session=0 THEN change END) -
     AVG(CASE WHEN session<>0 THEN change END) AS difference
 FROM move GROUP BY release_id, asset HAVING COUNT(*)=5
)
SELECT family, asset, COUNT(*) AS n,
       AVG(difference * CASE WHEN first_print>=consensus THEN 1 ELSE -1 END) AS aligned_move
FROM matched JOIN vintage USING (release_id)
WHERE consensus_at < as_of AND as_of < revised_at
GROUP BY family, asset ORDER BY family, asset;
