"""Live authorization checks. Run with PILOT_TEST_GROUP_ID and PILOT_OTHER_GROUP_ID.
Uses the temporary test-account session supplied by lovable auth-session.
No passwords, tokens or session files are stored in the repository.
"""
import asyncio
import os
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

async def main():
    group_id = os.environ['PILOT_TEST_GROUP_ID']
    other_id = os.environ['PILOT_OTHER_GROUP_ID']
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        storage = os.environ.get('PILOT_TEST_STORAGE_STATE')
        context = await browser.new_context(storage_state=storage) if storage else await signed_in_context(browser)
        page = await context.new_page()
        await page.goto('http://localhost:8080/', wait_until='networkidle')
        result = await page.evaluate('''async ({group, other}) => {
            const {supabase: s} = await import('/src/integrations/supabase/client.ts');
            const current = await s.auth.getUser();
            if (!current.data.user) throw Error('Signed-in test account required');
            const members = await s.from('members').select('id,user_id').eq('tontine_id',group);
            const ownedIds = (members.data ?? []).map(row => row.id);
            let foreignQuery = s.from('contributions').select('id').eq('tontine_id',other);
            if (other === group && ownedIds.length) foreignQuery = foreignQuery.not('member_id','in',`(${ownedIds.join(',')})`);
            const foreign = await foreignQuery;
            const admin = await s.rpc('get_pilot_admin_stats');
            const elevated = await s.from('platform_admins').insert({user_id:current.data.user.id});
            const identity = await s.from('members').update({user_id:current.data.user.id}).eq('tontine_id',group);
            return {ownOnly: members.data?.every(row => row.user_id === current.data.user.id),
                foreignRows:foreign.data?.length, adminDenied:!!admin.error,
                elevationDenied:!!elevated.error, identityDenied:!!identity.error};
        }''', {'group': group_id, 'other': other_id})
        assert result['ownOnly'] is True, 'Member must only read their own member rows'
        assert result['foreignRows'] == 0, 'Foreign financial rows must be hidden'
        assert result['adminDenied'] is True, 'Global statistics require platform-admin role'
        assert result['elevationDenied'] is True, 'Member cannot assign platform-admin role'
        assert result['identityDenied'] is True, 'Member cannot link identities to other records'
        print('Five live authorization rules passed.')
        await browser.close()

asyncio.run(main())
