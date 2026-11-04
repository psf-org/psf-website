from fastapi import APIRouter

from app.api.v1 import (
    admin_roles,
    ai_inquiry,
    analytics,
    announcements,
    articles,
    audit,
    auth,
    banners,
    business_connect_admin,
    business_connect_public,
    clusters,
    dashboard,
    events,
    galleries,
    galleries_public,
    health,
    inbox,
    leadership_public,
    lookups,
    newsletters,
    partners,
    profile,
    public_extras,
    public_homepage,
    reference,
    sms,
    staff,
    trade_missions,
)

ROUTERS = [
    health.router,
    auth.router,
    dashboard.router,
    profile.router,
    staff.router,
    reference.router_dept,
    reference.router_pos,
    audit.router,
    articles.router,
    newsletters.router,
    banners.router,
    banners.public_router,
    events.router,
    galleries.router,
    partners.router,
    sms.router,
    admin_roles.router,
    inbox.public_router,
    inbox.admin_router,
    announcements.public_router,
    announcements.admin_router,
    clusters.public_router,
    clusters.admin_router,
    public_extras.router,
    public_homepage.router,
    analytics.router,
    trade_missions.admin_router,
    trade_missions.public_router,
    ai_inquiry.public_router,
    ai_inquiry.admin_router,
    galleries_public.router,
    leadership_public.router,
    lookups.router,
    business_connect_public.router,
    business_connect_admin.router,
]

api_router = APIRouter(prefix="/api/v1")
for r in ROUTERS:
    api_router.include_router(r)


def iter_api_routes(app):
    from fastapi.routing import APIRoute, iter_route_contexts

    for ctx in iter_route_contexts(app.router.routes):
        if isinstance(ctx.route, APIRoute):
            yield ctx.methods or ctx.route.methods, ctx.path, ctx.route
