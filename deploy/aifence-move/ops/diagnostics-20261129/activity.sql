select coalesce(wait_event_type,'cpu'),coalesce(wait_event,'-'),case when query ilike '%file_%' then 'file catalog' when query ilike '%market%' then 'market' when query ilike '%agent%' then 'agent' else 'other' end,count(*),max(clock_timestamp()-query_start)::interval(0)
from pg_stat_activity where state='active' and pid!=pg_backend_pid() group by 1,2,3 order by 4 desc limit 8;
