import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { formatPilotDate } from '@/lib/pilot';
export function Improvements(){
 const {data=[]}=useQuery({queryKey:['improvements'],queryFn:async()=>{const {data,error}=await supabase.from('improvements').select('id,title,details,published_at').order('published_at',{ascending:false});if(error)throw error;return data;}});
 return <section className="mt-8 border-t pt-5"><h2 className="font-display text-xl font-semibold">Améliorations apportées</h2><ul className="mt-3 divide-y">{data.map(i=><li key={i.id} className="py-3"><b className="text-sm">{i.title}</b><p className="mt-1 break-words text-sm text-muted-foreground">{i.details}</p><p className="mt-1 text-xs text-muted-foreground">{formatPilotDate(i.published_at)}</p></li>)}</ul></section>;
}
