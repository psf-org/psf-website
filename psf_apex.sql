--
-- PostgreSQL database dump
--

\restrict SaZf01IqiHdYFFPlGVPM2lyrab1SHLKlZH3ZQc0jua98aWDmiOFL4aouZrUsL8J

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: trigger_set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trigger_set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


--
-- Name: trigger_stamp_timestamps(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trigger_stamp_timestamps() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: ai_inquiries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_inquiries (
    inquiry_id bigint NOT NULL,
    question text NOT NULL,
    context_url character varying(500),
    submitter_name character varying(300),
    submitter_email character varying(300),
    language character varying(10) DEFAULT 'en'::character varying,
    status character varying(20) DEFAULT 'new'::character varying NOT NULL,
    answer text,
    ip_address character varying(64),
    user_agent character varying(400),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    answered_at timestamp with time zone
);


--
-- Name: ai_inquiries_inquiry_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.ai_inquiries_inquiry_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ai_inquiries_inquiry_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.ai_inquiries_inquiry_id_seq OWNED BY public.ai_inquiries.inquiry_id;


--
-- Name: article_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.article_categories (
    category_id bigint NOT NULL,
    slug character varying(50) NOT NULL,
    name_en character varying(100) NOT NULL,
    name_rw character varying(100),
    name_fr character varying(100),
    description_en text,
    description_rw text,
    description_fr text,
    display_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_category_slug CHECK (((slug)::text ~ '^[a-z0-9-]+$'::text))
);


--
-- Name: article_categories_category_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.article_categories_category_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: article_categories_category_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.article_categories_category_id_seq OWNED BY public.article_categories.category_id;


--
-- Name: articles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.articles (
    article_id bigint NOT NULL,
    slug character varying(200) NOT NULL,
    title_en character varying(300) NOT NULL,
    title_rw character varying(300),
    title_fr character varying(300),
    excerpt_en character varying(500),
    excerpt_rw character varying(500),
    excerpt_fr character varying(500),
    body_en text NOT NULL,
    body_rw text,
    body_fr text,
    featured_image_path character varying(500),
    featured_image_alt_en character varying(300),
    featured_image_alt_rw character varying(300),
    featured_image_alt_fr character varying(300),
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    published_at timestamp with time zone,
    author_user_id bigint NOT NULL,
    author_name_cached character varying(300),
    category_id bigint,
    tags jsonb DEFAULT '[]'::jsonb NOT NULL,
    seo_title_en character varying(300),
    seo_description_en character varying(500),
    seo_title_rw character varying(300),
    seo_description_rw character varying(500),
    seo_title_fr character varying(300),
    seo_description_fr character varying(500),
    is_featured boolean DEFAULT false NOT NULL,
    ai_indexable boolean DEFAULT true NOT NULL,
    is_public_visible boolean DEFAULT true NOT NULL,
    view_count integer DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_article_published_state CHECK (((((status)::text = 'published'::text) AND (published_at IS NOT NULL)) OR ((status)::text <> 'published'::text))),
    CONSTRAINT chk_article_slug CHECK (((slug)::text ~ '^[a-z0-9-]+$'::text)),
    CONSTRAINT chk_article_status CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'review'::character varying, 'published'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: articles_article_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.articles_article_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: articles_article_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.articles_article_id_seq OWNED BY public.articles.article_id;


--
-- Name: associations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.associations (
    association_id bigint NOT NULL,
    cluster_id bigint NOT NULL,
    association_name character varying(300) NOT NULL,
    association_code character varying(30),
    description text,
    leader_name character varying(300) NOT NULL,
    leader_position character varying(150) DEFAULT 'Chairperson'::character varying NOT NULL,
    leader_photo_path character varying(500),
    leader_bio text,
    company_name character varying(300),
    tin_number character varying(20),
    email character varying(300),
    telephone character varying(50),
    address character varying(500),
    website_url character varying(500),
    managed_by_user_id bigint,
    managed_by_name_cached character varying(300),
    managed_by_email_cached character varying(300),
    is_publicly_visible boolean DEFAULT false NOT NULL,
    is_featured boolean DEFAULT false NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_assoc_status CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'suspended'::character varying, 'archived'::character varying, 'applicant'::character varying])::text[])))
);


--
-- Name: associations_association_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.associations_association_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: associations_association_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.associations_association_id_seq OWNED BY public.associations.association_id;


--
-- Name: banners; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.banners (
    banner_id bigint NOT NULL,
    title_en character varying(300),
    title_rw character varying(300),
    title_fr character varying(300),
    subtitle_en character varying(500),
    subtitle_rw character varying(500),
    subtitle_fr character varying(500),
    image_path character varying(500) NOT NULL,
    image_alt_en character varying(300),
    image_alt_rw character varying(300),
    image_alt_fr character varying(300),
    link_url character varying(500),
    link_label_en character varying(100),
    link_label_rw character varying(100),
    link_label_fr character varying(100),
    display_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    starts_at timestamp with time zone,
    ends_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    placement character varying(40) DEFAULT 'homepage_hero'::character varying NOT NULL
);


--
-- Name: banners_banner_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.banners_banner_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: banners_banner_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.banners_banner_id_seq OWNED BY public.banners.banner_id;


--
-- Name: bc_connection_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bc_connection_requests (
    request_id bigint NOT NULL,
    reference_code character varying(20) NOT NULL,
    requester_id bigint NOT NULL,
    target_id bigint NOT NULL,
    meeting_kind character varying(10) DEFAULT 'b2b'::character varying NOT NULL,
    connect_purpose character varying(30) DEFAULT 'explore'::character varying NOT NULL,
    subject character varying(200) NOT NULL,
    message text NOT NULL,
    proposed_windows jsonb DEFAULT '[]'::jsonb NOT NULL,
    duration_minutes integer DEFAULT 30 NOT NULL,
    mode character varying(20) DEFAULT 'in_person'::character varying NOT NULL,
    preferred_venue_id integer,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    response_token character varying(64) NOT NULL,
    responded_at timestamp with time zone,
    decline_reason text,
    expires_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT bc_req_not_self CHECK ((requester_id <> target_id))
);


--
-- Name: bc_connection_requests_request_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.bc_connection_requests_request_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: bc_connection_requests_request_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.bc_connection_requests_request_id_seq OWNED BY public.bc_connection_requests.request_id;


--
-- Name: bc_facilitators; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bc_facilitators (
    facilitator_id integer NOT NULL,
    user_id integer NOT NULL,
    name_cached character varying(200),
    is_active boolean DEFAULT true NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: bc_facilitators_facilitator_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.bc_facilitators_facilitator_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: bc_facilitators_facilitator_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.bc_facilitators_facilitator_id_seq OWNED BY public.bc_facilitators.facilitator_id;


--
-- Name: bc_meetings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bc_meetings (
    meeting_id bigint NOT NULL,
    request_id bigint NOT NULL,
    reference_code character varying(20) NOT NULL,
    venue_id integer,
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone NOT NULL,
    mode character varying(20) DEFAULT 'in_person'::character varying NOT NULL,
    meeting_link character varying(400),
    facilitator_user_id integer,
    facilitator_name_cached character varying(200),
    approved_by_user_id integer,
    approved_by_name_cached character varying(200),
    approved_at timestamp with time zone,
    status character varying(20) DEFAULT 'scheduled'::character varying NOT NULL,
    checked_in_at timestamp with time zone,
    outcome_notes text,
    outcome_rating smallint,
    deal_intent character varying(20),
    fee_amount numeric(12,2) DEFAULT 0 NOT NULL,
    fee_currency character varying(3) DEFAULT 'RWF'::character varying NOT NULL,
    payment_status character varying(20) DEFAULT 'not_required'::character varying NOT NULL,
    payment_ref character varying(100),
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT bc_meet_time_order CHECK ((ends_at > starts_at))
);


--
-- Name: bc_meetings_meeting_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.bc_meetings_meeting_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: bc_meetings_meeting_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.bc_meetings_meeting_id_seq OWNED BY public.bc_meetings.meeting_id;


--
-- Name: bc_profile_photos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bc_profile_photos (
    photo_id bigint NOT NULL,
    profile_id bigint NOT NULL,
    image_path character varying(500) NOT NULL,
    caption character varying(300),
    display_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: bc_profile_photos_photo_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.bc_profile_photos_photo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: bc_profile_photos_photo_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.bc_profile_photos_photo_id_seq OWNED BY public.bc_profile_photos.photo_id;


--
-- Name: bc_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bc_profiles (
    profile_id bigint NOT NULL,
    slug character varying(160) NOT NULL,
    display_name character varying(300) NOT NULL,
    legal_name character varying(300),
    profile_type character varying(20) DEFAULT 'company'::character varying NOT NULL,
    tagline character varying(300),
    about_en text,
    about_rw text,
    about_fr text,
    logo_path character varying(500),
    cover_image_path character varying(500),
    year_founded integer,
    employee_band character varying(20),
    sector_id integer,
    cluster character varying(30) DEFAULT 'unassigned'::character varying NOT NULL,
    tags jsonb DEFAULT '[]'::jsonb NOT NULL,
    offers_en text,
    seeks_en text,
    interests jsonb DEFAULT '[]'::jsonb NOT NULL,
    country character varying(100) DEFAULT 'Rwanda'::character varying NOT NULL,
    province_state character varying(120),
    city character varying(120),
    address_line character varying(300),
    latitude numeric(10,7),
    longitude numeric(10,7),
    website character varying(300),
    phone character varying(30) NOT NULL,
    whatsapp character varying(30),
    email character varying(300),
    socials jsonb DEFAULT '{}'::jsonb NOT NULL,
    contact_name character varying(200) NOT NULL,
    contact_position character varying(150),
    preferred_language character varying(5) DEFAULT 'en'::character varying NOT NULL,
    is_psf_member boolean DEFAULT false NOT NULL,
    membership_no character varying(50),
    tin character varying(30),
    source character varying(20) DEFAULT 'self_registered'::character varying NOT NULL,
    external_ref character varying(100),
    is_exhibitor boolean DEFAULT false NOT NULL,
    expo_edition character varying(40),
    stand_no character varying(30),
    manage_token character varying(64) NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    is_public_visible boolean DEFAULT true NOT NULL,
    open_to_requests boolean DEFAULT true NOT NULL,
    is_featured boolean DEFAULT false NOT NULL,
    verified_at timestamp with time zone,
    verified_by_user_id integer,
    verified_by_name_cached character varying(200),
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: bc_profiles_profile_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.bc_profiles_profile_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: bc_profiles_profile_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.bc_profiles_profile_id_seq OWNED BY public.bc_profiles.profile_id;


--
-- Name: bc_sectors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bc_sectors (
    sector_id integer NOT NULL,
    slug character varying(80) NOT NULL,
    name_en character varying(120) NOT NULL,
    name_rw character varying(120),
    name_fr character varying(120),
    cluster character varying(30) DEFAULT 'unassigned'::character varying NOT NULL,
    icon character varying(40),
    description_en text,
    display_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: bc_sectors_sector_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.bc_sectors_sector_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: bc_sectors_sector_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.bc_sectors_sector_id_seq OWNED BY public.bc_sectors.sector_id;


--
-- Name: bc_venues; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bc_venues (
    venue_id integer NOT NULL,
    name character varying(150) NOT NULL,
    slug character varying(120) NOT NULL,
    venue_type character varying(20) DEFAULT 'psf_office'::character varying NOT NULL,
    address character varying(300),
    capacity integer DEFAULT 4 NOT NULL,
    open_from time without time zone DEFAULT '08:00:00'::time without time zone NOT NULL,
    open_to time without time zone DEFAULT '18:00:00'::time without time zone NOT NULL,
    is_bookable boolean DEFAULT true NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: bc_venues_venue_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.bc_venues_venue_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: bc_venues_venue_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.bc_venues_venue_id_seq OWNED BY public.bc_venues.venue_id;


--
-- Name: cluster_leaders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cluster_leaders (
    leader_id bigint NOT NULL,
    cluster_id bigint NOT NULL,
    staff_user_id bigint NOT NULL,
    staff_name_cached character varying(300) NOT NULL,
    staff_position_cached character varying(200),
    staff_email_cached character varying(300),
    staff_photo_path character varying(500),
    title character varying(200) NOT NULL,
    bio_en text,
    bio_rw text,
    bio_fr text,
    term_start date NOT NULL,
    term_end date,
    is_current boolean DEFAULT true NOT NULL,
    achievements_en text,
    achievements_rw text,
    achievements_fr text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_cluster_leader_current CHECK ((((is_current = true) AND (term_end IS NULL)) OR ((is_current = false) AND (term_end IS NOT NULL)))),
    CONSTRAINT chk_cluster_leader_window CHECK (((term_end IS NULL) OR (term_end >= term_start)))
);


--
-- Name: cluster_leaders_leader_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cluster_leaders_leader_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: cluster_leaders_leader_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.cluster_leaders_leader_id_seq OWNED BY public.cluster_leaders.leader_id;


--
-- Name: clusters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clusters (
    cluster_id bigint NOT NULL,
    cluster_code character varying(20) NOT NULL,
    slug character varying(50) NOT NULL,
    name_en character varying(200) NOT NULL,
    name_rw character varying(200),
    name_fr character varying(200),
    tagline_en character varying(300),
    tagline_rw character varying(300),
    tagline_fr character varying(300),
    description_en text,
    description_rw text,
    description_fr text,
    content_en text,
    content_rw text,
    content_fr text,
    cover_image_path character varying(500),
    icon_image_path character varying(500),
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    associations_publicly_visible boolean DEFAULT false NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_cluster_status CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'inactive'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: clusters_cluster_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.clusters_cluster_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: clusters_cluster_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.clusters_cluster_id_seq OWNED BY public.clusters.cluster_id;


--
-- Name: events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.events (
    event_id bigint NOT NULL,
    slug character varying(200) NOT NULL,
    title_en character varying(300) NOT NULL,
    title_rw character varying(300),
    title_fr character varying(300),
    description_en text,
    description_rw text,
    description_fr text,
    location_name character varying(300),
    location_address character varying(500),
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone,
    is_all_day boolean DEFAULT false NOT NULL,
    cover_image_path character varying(500),
    cover_image_alt_en character varying(300),
    registration_required boolean DEFAULT false NOT NULL,
    registration_url character varying(500),
    attendee_capacity integer,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    published_at timestamp with time zone,
    author_user_id bigint NOT NULL,
    author_name_cached character varying(300),
    view_count integer DEFAULT 0 NOT NULL,
    is_featured boolean DEFAULT false NOT NULL,
    ai_indexable boolean DEFAULT true NOT NULL,
    is_public_visible boolean DEFAULT true NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    start_at timestamp with time zone,
    event_type character varying(30) DEFAULT 'other'::character varying NOT NULL,
    series character varying(50),
    is_publicly_visible boolean DEFAULT true NOT NULL,
    location_summary character varying(300),
    province character varying(50),
    district character varying(100),
    contact_name character varying(200),
    contact_email character varying(200),
    contact_phone character varying(50),
    registration_deadline timestamp with time zone,
    subtitle_en character varying(500),
    subtitle_rw character varying(500),
    subtitle_fr character varying(500),
    body_en text,
    body_rw text,
    body_fr text,
    venue character varying(300),
    venue_address character varying(500),
    gallery_images jsonb DEFAULT '[]'::jsonb NOT NULL,
    CONSTRAINT chk_events_event_type CHECK (((event_type)::text = ANY ((ARRAY['exhibition'::character varying, 'ritf_expo'::character varying, 'gbf'::character varying, 'conference'::character varying, 'workshop'::character varying, 'webinar'::character varying, 'trade_mission'::character varying, 'ceremony'::character varying, 'other'::character varying])::text[]))),
    CONSTRAINT chk_events_slug CHECK (((slug)::text ~ '^[a-z0-9-]+$'::text)),
    CONSTRAINT chk_events_status CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'review'::character varying, 'published'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: events_event_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.events_event_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: events_event_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.events_event_id_seq OWNED BY public.events.event_id;


--
-- Name: galleries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.galleries (
    gallery_id bigint NOT NULL,
    slug character varying(200) NOT NULL,
    title_en character varying(300) NOT NULL,
    title_rw character varying(300),
    title_fr character varying(300),
    description_en text,
    description_rw text,
    description_fr text,
    cover_image_path character varying(500),
    event_id bigint,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    published_at timestamp with time zone,
    author_user_id bigint NOT NULL,
    author_name_cached character varying(300),
    is_featured boolean DEFAULT false NOT NULL,
    ai_indexable boolean DEFAULT true NOT NULL,
    is_public_visible boolean DEFAULT true NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_galleries_slug CHECK (((slug)::text ~ '^[a-z0-9-]+$'::text)),
    CONSTRAINT chk_galleries_status CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: galleries_gallery_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.galleries_gallery_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: galleries_gallery_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.galleries_gallery_id_seq OWNED BY public.galleries.gallery_id;


--
-- Name: gallery_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.gallery_items (
    item_id bigint NOT NULL,
    gallery_id bigint NOT NULL,
    image_path character varying(500) NOT NULL,
    caption_en character varying(500),
    caption_rw character varying(500),
    caption_fr character varying(500),
    alt_en character varying(300),
    alt_rw character varying(300),
    alt_fr character varying(300),
    display_order integer DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: gallery_items_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.gallery_items_item_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: gallery_items_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.gallery_items_item_id_seq OWNED BY public.gallery_items.item_id;


--
-- Name: inbox_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inbox_messages (
    message_id bigint NOT NULL,
    category character varying(20) NOT NULL,
    subject character varying(300),
    body text NOT NULL,
    submitter_name character varying(300) NOT NULL,
    submitter_email character varying(300),
    submitter_phone character varying(50),
    submitter_organization character varying(300),
    service_category character varying(30),
    service_event_id bigint,
    status character varying(20) DEFAULT 'new'::character varying NOT NULL,
    assigned_to_user_id bigint,
    assigned_to_name_cached character varying(300),
    response_text text,
    response_via character varying(20),
    responded_at timestamp with time zone,
    responded_by_user_id bigint,
    responded_by_name_cached character varying(300),
    is_testimonial_approved boolean DEFAULT false NOT NULL,
    testimonial_display_text text,
    testimonial_approved_at timestamp with time zone,
    testimonial_approved_by_user_id bigint,
    source_url character varying(500),
    submitter_ip character varying(50),
    submitter_user_agent character varying(500),
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_inbox_category CHECK (((category)::text = ANY ((ARRAY['contact'::character varying, 'suggestion'::character varying, 'complaint'::character varying, 'testimonial'::character varying, 'ai_query'::character varying])::text[]))),
    CONSTRAINT chk_inbox_has_contact CHECK (((submitter_email IS NOT NULL) OR (submitter_phone IS NOT NULL))),
    CONSTRAINT chk_inbox_response_via CHECK (((response_via IS NULL) OR ((response_via)::text = ANY ((ARRAY['email'::character varying, 'sms'::character varying, 'phone'::character varying, 'none'::character varying])::text[])))),
    CONSTRAINT chk_inbox_service_category CHECK (((service_category IS NULL) OR ((service_category)::text = ANY ((ARRAY['exhibitions'::character varying, 'trade_mission'::character varying, 'advocacy'::character varying, 'trainings'::character varying, 'health_scheme'::character varying, 'networking'::character varying, 'membership'::character varying, 'other'::character varying, 'general'::character varying])::text[])))),
    CONSTRAINT chk_inbox_status CHECK (((status)::text = ANY ((ARRAY['new'::character varying, 'in_progress'::character varying, 'resolved'::character varying, 'spam'::character varying])::text[])))
);


--
-- Name: inbox_messages_message_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.inbox_messages_message_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: inbox_messages_message_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.inbox_messages_message_id_seq OWNED BY public.inbox_messages.message_id;


--
-- Name: newsletter_subscribers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.newsletter_subscribers (
    subscriber_id bigint NOT NULL,
    email character varying(300) NOT NULL,
    full_name character varying(300),
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    language character varying(5) DEFAULT 'en'::character varying NOT NULL,
    categories jsonb DEFAULT '["general"]'::jsonb NOT NULL,
    source character varying(50) DEFAULT 'website'::character varying NOT NULL,
    source_url character varying(500),
    ip_address character varying(45),
    user_agent text,
    confirmation_token character varying(128),
    confirmed_at timestamp with time zone,
    unsubscribe_token character varying(128) NOT NULL,
    unsubscribed_at timestamp with time zone,
    unsubscribe_reason text,
    last_email_sent_at timestamp with time zone,
    total_emails_sent integer DEFAULT 0 NOT NULL,
    bounce_count integer DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_newsletter_language CHECK (((language)::text = ANY ((ARRAY['en'::character varying, 'rw'::character varying, 'fr'::character varying])::text[]))),
    CONSTRAINT chk_newsletter_status CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'active'::character varying, 'unsubscribed'::character varying, 'bounced'::character varying])::text[])))
);


--
-- Name: newsletter_subscribers_subscriber_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.newsletter_subscribers_subscriber_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: newsletter_subscribers_subscriber_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.newsletter_subscribers_subscriber_id_seq OWNED BY public.newsletter_subscribers.subscriber_id;


--
-- Name: newsletters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.newsletters (
    newsletter_id bigint NOT NULL,
    slug character varying(200) NOT NULL,
    title_en character varying(300) NOT NULL,
    title_rw character varying(300),
    title_fr character varying(300),
    description_en text,
    description_rw text,
    description_fr text,
    pdf_path character varying(500) NOT NULL,
    pdf_size_bytes bigint,
    thumbnail_path character varying(500),
    publication_month date NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    published_at timestamp with time zone,
    author_user_id bigint NOT NULL,
    author_name_cached character varying(300),
    download_count integer DEFAULT 0 NOT NULL,
    is_featured boolean DEFAULT false NOT NULL,
    ai_indexable boolean DEFAULT true NOT NULL,
    is_public_visible boolean DEFAULT true NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_newsletter_slug CHECK (((slug)::text ~ '^[a-z0-9-]+$'::text)),
    CONSTRAINT chk_newsletter_status CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: newsletters_newsletter_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.newsletters_newsletter_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: newsletters_newsletter_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.newsletters_newsletter_id_seq OWNED BY public.newsletters.newsletter_id;


--
-- Name: page_views; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.page_views (
    view_id bigint NOT NULL,
    path character varying(500) NOT NULL,
    session_id_hash character varying(64) NOT NULL,
    referrer_host character varying(200),
    country_code character varying(2),
    user_agent_class character varying(16) DEFAULT 'unknown'::character varying NOT NULL,
    language character varying(5),
    viewed_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_ua_class CHECK (((user_agent_class)::text = ANY ((ARRAY['mobile'::character varying, 'tablet'::character varying, 'desktop'::character varying, 'bot'::character varying, 'unknown'::character varying])::text[])))
);


--
-- Name: page_views_view_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.page_views_view_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: page_views_view_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.page_views_view_id_seq OWNED BY public.page_views.view_id;


--
-- Name: partners; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.partners (
    partner_id bigint NOT NULL,
    slug character varying(200) NOT NULL,
    name character varying(300) NOT NULL,
    description_en text,
    description_rw text,
    description_fr text,
    logo_path character varying(500),
    website_url character varying(500),
    category character varying(50) DEFAULT 'standard'::character varying NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_partners_category CHECK (((category)::text = ANY ((ARRAY['platinum'::character varying, 'gold'::character varying, 'silver'::character varying, 'bronze'::character varying, 'media'::character varying, 'institutional'::character varying, 'standard'::character varying])::text[]))),
    CONSTRAINT chk_partners_slug CHECK (((slug)::text ~ '^[a-z0-9-]+$'::text))
);


--
-- Name: partners_partner_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.partners_partner_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: partners_partner_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.partners_partner_id_seq OWNED BY public.partners.partner_id;


--
-- Name: site_announcements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.site_announcements (
    announcement_id bigint NOT NULL,
    announcement_type character varying(30) NOT NULL,
    layout_variant character varying(20) DEFAULT 'compact_3zone'::character varying NOT NULL,
    title_en character varying(200),
    title_rw character varying(200),
    title_fr character varying(200),
    subtitle_en character varying(200),
    subtitle_rw character varying(200),
    subtitle_fr character varying(200),
    tagline_en character varying(300),
    tagline_rw character varying(300),
    tagline_fr character varying(300),
    countdown_target_at timestamp with time zone,
    countdown_label_en character varying(50) DEFAULT 'DAYS LEFT'::character varying NOT NULL,
    countdown_label_rw character varying(50),
    countdown_label_fr character varying(50),
    background_color character varying(20) DEFAULT '#1a1a1a'::character varying NOT NULL,
    text_color character varying(20) DEFAULT '#ffffff'::character varying NOT NULL,
    accent_color character varying(20),
    icon_image_path character varying(500),
    background_image_path character varying(500),
    cta_label_en character varying(50),
    cta_label_rw character varying(50),
    cta_label_fr character varying(50),
    cta_url character varying(500),
    cta_open_in_new_tab boolean DEFAULT false NOT NULL,
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    requires_super_admin boolean DEFAULT false NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    created_by_user_id bigint NOT NULL,
    created_by_name_cached character varying(300),
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_announcement_layout CHECK (((layout_variant)::text = ANY ((ARRAY['compact_3zone'::character varying, 'marquee_headline'::character varying])::text[]))),
    CONSTRAINT chk_announcement_status CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'hidden'::character varying, 'archived'::character varying])::text[]))),
    CONSTRAINT chk_announcement_type CHECK (((announcement_type)::text = ANY ((ARRAY['commemoration'::character varying, 'membership'::character varying, 'expo'::character varying, 'custom'::character varying])::text[]))),
    CONSTRAINT chk_announcement_window CHECK ((ends_at > starts_at))
);


--
-- Name: site_announcements_announcement_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.site_announcements_announcement_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: site_announcements_announcement_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.site_announcements_announcement_id_seq OWNED BY public.site_announcements.announcement_id;


--
-- Name: trade_mission_registrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.trade_mission_registrations (
    registration_id bigint NOT NULL,
    mission_id bigint NOT NULL,
    registrant_name character varying(200) NOT NULL,
    registrant_email character varying(200) NOT NULL,
    registrant_phone character varying(50),
    company_name character varying(200),
    job_title character varying(150),
    industry character varying(100),
    is_psf_member boolean DEFAULT false NOT NULL,
    psf_member_id character varying(100),
    cluster_code character varying(20),
    objectives text,
    notes text,
    status character varying(20) DEFAULT 'interested'::character varying NOT NULL,
    confirmed_at timestamp with time zone,
    cancelled_at timestamp with time zone,
    source character varying(50) DEFAULT 'website'::character varying NOT NULL,
    ip_address character varying(45),
    user_agent text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_tmr_status CHECK (((status)::text = ANY ((ARRAY['interested'::character varying, 'confirmed'::character varying, 'waitlisted'::character varying, 'cancelled'::character varying, 'attended'::character varying])::text[])))
);


--
-- Name: trade_mission_registrations_registration_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.trade_mission_registrations_registration_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: trade_mission_registrations_registration_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.trade_mission_registrations_registration_id_seq OWNED BY public.trade_mission_registrations.registration_id;


--
-- Name: trade_missions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.trade_missions (
    mission_id bigint NOT NULL,
    mission_code character varying(50) NOT NULL,
    slug character varying(200) NOT NULL,
    title_en character varying(300) NOT NULL,
    title_rw character varying(300),
    title_fr character varying(300),
    summary_en text,
    summary_rw text,
    summary_fr text,
    content_en text,
    content_rw text,
    content_fr text,
    destination_country character varying(100) NOT NULL,
    destination_city character varying(100),
    country_iso2 character varying(2),
    country_flag_emoji character varying(8),
    departure_date date NOT NULL,
    return_date date NOT NULL,
    registration_deadline date,
    max_participants integer,
    current_participants integer DEFAULT 0 NOT NULL,
    lead_organizer_user_id bigint,
    lead_organizer_name_cached character varying(200),
    lead_organizer_email_cached character varying(200),
    target_industries jsonb DEFAULT '[]'::jsonb NOT NULL,
    target_cluster_codes jsonb DEFAULT '[]'::jsonb NOT NULL,
    cover_image_path character varying(500),
    gallery_images jsonb DEFAULT '[]'::jsonb NOT NULL,
    registration_url character varying(500),
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    is_featured boolean DEFAULT false NOT NULL,
    is_publicly_visible boolean DEFAULT false NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_by_user_id bigint,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_tm_dates CHECK ((return_date >= departure_date)),
    CONSTRAINT chk_tm_status CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'open'::character varying, 'closed'::character varying, 'completed'::character varying, 'cancelled'::character varying])::text[])))
);


--
-- Name: trade_missions_mission_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.trade_missions_mission_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: trade_missions_mission_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.trade_missions_mission_id_seq OWNED BY public.trade_missions.mission_id;


--
-- Name: ai_inquiries inquiry_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_inquiries ALTER COLUMN inquiry_id SET DEFAULT nextval('public.ai_inquiries_inquiry_id_seq'::regclass);


--
-- Name: article_categories category_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article_categories ALTER COLUMN category_id SET DEFAULT nextval('public.article_categories_category_id_seq'::regclass);


--
-- Name: articles article_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.articles ALTER COLUMN article_id SET DEFAULT nextval('public.articles_article_id_seq'::regclass);


--
-- Name: associations association_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.associations ALTER COLUMN association_id SET DEFAULT nextval('public.associations_association_id_seq'::regclass);


--
-- Name: banners banner_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners ALTER COLUMN banner_id SET DEFAULT nextval('public.banners_banner_id_seq'::regclass);


--
-- Name: bc_connection_requests request_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_connection_requests ALTER COLUMN request_id SET DEFAULT nextval('public.bc_connection_requests_request_id_seq'::regclass);


--
-- Name: bc_facilitators facilitator_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_facilitators ALTER COLUMN facilitator_id SET DEFAULT nextval('public.bc_facilitators_facilitator_id_seq'::regclass);


--
-- Name: bc_meetings meeting_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_meetings ALTER COLUMN meeting_id SET DEFAULT nextval('public.bc_meetings_meeting_id_seq'::regclass);


--
-- Name: bc_profile_photos photo_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_profile_photos ALTER COLUMN photo_id SET DEFAULT nextval('public.bc_profile_photos_photo_id_seq'::regclass);


--
-- Name: bc_profiles profile_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_profiles ALTER COLUMN profile_id SET DEFAULT nextval('public.bc_profiles_profile_id_seq'::regclass);


--
-- Name: bc_sectors sector_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_sectors ALTER COLUMN sector_id SET DEFAULT nextval('public.bc_sectors_sector_id_seq'::regclass);


--
-- Name: bc_venues venue_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_venues ALTER COLUMN venue_id SET DEFAULT nextval('public.bc_venues_venue_id_seq'::regclass);


--
-- Name: cluster_leaders leader_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cluster_leaders ALTER COLUMN leader_id SET DEFAULT nextval('public.cluster_leaders_leader_id_seq'::regclass);


--
-- Name: clusters cluster_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clusters ALTER COLUMN cluster_id SET DEFAULT nextval('public.clusters_cluster_id_seq'::regclass);


--
-- Name: events event_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.events ALTER COLUMN event_id SET DEFAULT nextval('public.events_event_id_seq'::regclass);


--
-- Name: galleries gallery_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.galleries ALTER COLUMN gallery_id SET DEFAULT nextval('public.galleries_gallery_id_seq'::regclass);


--
-- Name: gallery_items item_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gallery_items ALTER COLUMN item_id SET DEFAULT nextval('public.gallery_items_item_id_seq'::regclass);


--
-- Name: inbox_messages message_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inbox_messages ALTER COLUMN message_id SET DEFAULT nextval('public.inbox_messages_message_id_seq'::regclass);


--
-- Name: newsletter_subscribers subscriber_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletter_subscribers ALTER COLUMN subscriber_id SET DEFAULT nextval('public.newsletter_subscribers_subscriber_id_seq'::regclass);


--
-- Name: newsletters newsletter_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletters ALTER COLUMN newsletter_id SET DEFAULT nextval('public.newsletters_newsletter_id_seq'::regclass);


--
-- Name: page_views view_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.page_views ALTER COLUMN view_id SET DEFAULT nextval('public.page_views_view_id_seq'::regclass);


--
-- Name: partners partner_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.partners ALTER COLUMN partner_id SET DEFAULT nextval('public.partners_partner_id_seq'::regclass);


--
-- Name: site_announcements announcement_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_announcements ALTER COLUMN announcement_id SET DEFAULT nextval('public.site_announcements_announcement_id_seq'::regclass);


--
-- Name: trade_mission_registrations registration_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trade_mission_registrations ALTER COLUMN registration_id SET DEFAULT nextval('public.trade_mission_registrations_registration_id_seq'::regclass);


--
-- Name: trade_missions mission_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trade_missions ALTER COLUMN mission_id SET DEFAULT nextval('public.trade_missions_mission_id_seq'::regclass);


--
-- Data for Name: ai_inquiries; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.ai_inquiries (inquiry_id, question, context_url, submitter_name, submitter_email, language, status, answer, ip_address, user_agent, created_at, answered_at) FROM stdin;
\.


--
-- Data for Name: article_categories; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.article_categories (category_id, slug, name_en, name_rw, name_fr, description_en, description_rw, description_fr, display_order, is_active, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: articles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.articles (article_id, slug, title_en, title_rw, title_fr, excerpt_en, excerpt_rw, excerpt_fr, body_en, body_rw, body_fr, featured_image_path, featured_image_alt_en, featured_image_alt_rw, featured_image_alt_fr, status, published_at, author_user_id, author_name_cached, category_id, tags, seo_title_en, seo_description_en, seo_title_rw, seo_description_rw, seo_title_fr, seo_description_fr, is_featured, ai_indexable, is_public_visible, view_count, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: associations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.associations (association_id, cluster_id, association_name, association_code, description, leader_name, leader_position, leader_photo_path, leader_bio, company_name, tin_number, email, telephone, address, website_url, managed_by_user_id, managed_by_name_cached, managed_by_email_cached, is_publicly_visible, is_featured, status, display_order, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: banners; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.banners (banner_id, title_en, title_rw, title_fr, subtitle_en, subtitle_rw, subtitle_fr, image_path, image_alt_en, image_alt_rw, image_alt_fr, link_url, link_label_en, link_label_rw, link_label_fr, display_order, is_active, starts_at, ends_at, metadata, created_at, updated_at, placement) FROM stdin;
\.


--
-- Data for Name: bc_connection_requests; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.bc_connection_requests (request_id, reference_code, requester_id, target_id, meeting_kind, connect_purpose, subject, message, proposed_windows, duration_minutes, mode, preferred_venue_id, status, response_token, responded_at, decline_reason, expires_at, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: bc_facilitators; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.bc_facilitators (facilitator_id, user_id, name_cached, is_active, notes, created_at) FROM stdin;
\.


--
-- Data for Name: bc_meetings; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.bc_meetings (meeting_id, request_id, reference_code, venue_id, starts_at, ends_at, mode, meeting_link, facilitator_user_id, facilitator_name_cached, approved_by_user_id, approved_by_name_cached, approved_at, status, checked_in_at, outcome_notes, outcome_rating, deal_intent, fee_amount, fee_currency, payment_status, payment_ref, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: bc_profile_photos; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.bc_profile_photos (photo_id, profile_id, image_path, caption, display_order, created_at) FROM stdin;
\.


--
-- Data for Name: bc_profiles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.bc_profiles (profile_id, slug, display_name, legal_name, profile_type, tagline, about_en, about_rw, about_fr, logo_path, cover_image_path, year_founded, employee_band, sector_id, cluster, tags, offers_en, seeks_en, interests, country, province_state, city, address_line, latitude, longitude, website, phone, whatsapp, email, socials, contact_name, contact_position, preferred_language, is_psf_member, membership_no, tin, source, external_ref, is_exhibitor, expo_edition, stand_no, manage_token, status, is_public_visible, open_to_requests, is_featured, verified_at, verified_by_user_id, verified_by_name_cached, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: bc_sectors; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.bc_sectors (sector_id, slug, name_en, name_rw, name_fr, cluster, icon, description_en, display_order, is_active, created_at) FROM stdin;
1	agribusiness	Agri-business & Food	\N	\N	agriculture	leaf	\N	1	t	2026-07-22 19:37:44.061189+02
2	manufacturing	Manufacturing & Industry	\N	\N	industry	factory	\N	2	t	2026-07-22 19:37:44.061189+02
3	trade-retail	Trade & Retail	\N	\N	trade	store	\N	3	t	2026-07-22 19:37:44.061189+02
4	ict-digital	ICT & Digital	\N	\N	service	cpu	\N	4	t	2026-07-22 19:37:44.061189+02
5	construction	Construction & Real Estate	\N	\N	industry	building	\N	5	t	2026-07-22 19:37:44.061189+02
6	tourism	Tourism & Hospitality	\N	\N	service	palm	\N	6	t	2026-07-22 19:37:44.061189+02
7	finance	Finance & Insurance	\N	\N	service	bank	\N	7	t	2026-07-22 19:37:44.061189+02
8	energy	Energy & Environment	\N	\N	specialized	bolt	\N	8	t	2026-07-22 19:37:44.061189+02
9	health	Health & Pharma	\N	\N	service	health	\N	9	t	2026-07-22 19:37:44.061189+02
10	creative	Creative & Media	\N	\N	service	palette	\N	10	t	2026-07-22 19:37:44.061189+02
11	logistics	Transport & Logistics	\N	\N	trade	truck	\N	11	t	2026-07-22 19:37:44.061189+02
12	education	Education & Training	\N	\N	service	book	\N	12	t	2026-07-22 19:37:44.061189+02
13	mining	Mining & Materials	\N	\N	specialized	gem	\N	13	t	2026-07-22 19:37:44.061189+02
14	crafts	Crafts & Handmade	\N	\N	specialized	scissors	\N	14	t	2026-07-22 19:37:44.061189+02
15	professional	Professional Services	\N	\N	service	briefcase	\N	15	t	2026-07-22 19:37:44.061189+02
16	other	Other	\N	\N	unassigned	dots	\N	99	t	2026-07-22 19:37:44.061189+02
\.


--
-- Data for Name: bc_venues; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.bc_venues (venue_id, name, slug, venue_type, address, capacity, open_from, open_to, is_bookable, display_order, metadata, created_at, updated_at) FROM stdin;
1	Board Room 1	board-room-1	psf_office	PSF Head Office, Kigali	12	08:00:00	18:00:00	t	1	{}	2026-07-22 19:37:44.061189+02	2026-07-22 19:37:44.061189+02
2	Board Room 2	board-room-2	psf_office	PSF Head Office, Kigali	8	08:00:00	18:00:00	t	2	{}	2026-07-22 19:37:44.061189+02	2026-07-22 19:37:44.061189+02
3	Meeting Room A	meeting-a	psf_office	PSF Head Office, Kigali	4	08:00:00	18:00:00	t	3	{}	2026-07-22 19:37:44.061189+02	2026-07-22 19:37:44.061189+02
4	Meeting Room B	meeting-b	psf_office	PSF Head Office, Kigali	4	08:00:00	18:00:00	t	4	{}	2026-07-22 19:37:44.061189+02	2026-07-22 19:37:44.061189+02
5	Expo Business Lounge	expo-lounge	expo_ground	Gikondo Expo Grounds	20	09:00:00	19:00:00	t	5	{}	2026-07-22 19:37:44.061189+02	2026-07-22 19:37:44.061189+02
6	External / Rented	external	external	Assigned per booking	50	06:00:00	22:00:00	t	6	{}	2026-07-22 19:37:44.061189+02	2026-07-22 19:37:44.061189+02
7	Online (Virtual)	virtual	virtual	\N	999	00:00:00	23:59:00	t	7	{}	2026-07-22 19:37:44.061189+02	2026-07-22 19:37:44.061189+02
\.


--
-- Data for Name: cluster_leaders; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.cluster_leaders (leader_id, cluster_id, staff_user_id, staff_name_cached, staff_position_cached, staff_email_cached, staff_photo_path, title, bio_en, bio_rw, bio_fr, term_start, term_end, is_current, achievements_en, achievements_rw, achievements_fr, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: clusters; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.clusters (cluster_id, cluster_code, slug, name_en, name_rw, name_fr, tagline_en, tagline_rw, tagline_fr, description_en, description_rw, description_fr, content_en, content_rw, content_fr, cover_image_path, icon_image_path, status, associations_publicly_visible, display_order, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: events; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.events (event_id, slug, title_en, title_rw, title_fr, description_en, description_rw, description_fr, location_name, location_address, starts_at, ends_at, is_all_day, cover_image_path, cover_image_alt_en, registration_required, registration_url, attendee_capacity, status, published_at, author_user_id, author_name_cached, view_count, is_featured, ai_indexable, is_public_visible, metadata, created_at, updated_at, start_at, event_type, series, is_publicly_visible, location_summary, province, district, contact_name, contact_email, contact_phone, registration_deadline, subtitle_en, subtitle_rw, subtitle_fr, body_en, body_rw, body_fr, venue, venue_address, gallery_images) FROM stdin;
\.


--
-- Data for Name: galleries; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.galleries (gallery_id, slug, title_en, title_rw, title_fr, description_en, description_rw, description_fr, cover_image_path, event_id, status, published_at, author_user_id, author_name_cached, is_featured, ai_indexable, is_public_visible, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: gallery_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.gallery_items (item_id, gallery_id, image_path, caption_en, caption_rw, caption_fr, alt_en, alt_rw, alt_fr, display_order, metadata, created_at) FROM stdin;
\.


--
-- Data for Name: inbox_messages; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.inbox_messages (message_id, category, subject, body, submitter_name, submitter_email, submitter_phone, submitter_organization, service_category, service_event_id, status, assigned_to_user_id, assigned_to_name_cached, response_text, response_via, responded_at, responded_by_user_id, responded_by_name_cached, is_testimonial_approved, testimonial_display_text, testimonial_approved_at, testimonial_approved_by_user_id, source_url, submitter_ip, submitter_user_agent, metadata, submitted_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: newsletter_subscribers; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.newsletter_subscribers (subscriber_id, email, full_name, status, language, categories, source, source_url, ip_address, user_agent, confirmation_token, confirmed_at, unsubscribe_token, unsubscribed_at, unsubscribe_reason, last_email_sent_at, total_emails_sent, bounce_count, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: newsletters; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.newsletters (newsletter_id, slug, title_en, title_rw, title_fr, description_en, description_rw, description_fr, pdf_path, pdf_size_bytes, thumbnail_path, publication_month, status, published_at, author_user_id, author_name_cached, download_count, is_featured, ai_indexable, is_public_visible, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: page_views; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.page_views (view_id, path, session_id_hash, referrer_host, country_code, user_agent_class, language, viewed_at) FROM stdin;
1	/	92ea3eca2e4165f606d3e1355f0ba1dfe209b505b8f4e2b12d9939a160fff43f	\N	\N	desktop	en	2026-08-11 06:24:20.108144+02
2	/	4079bfa3d8edff9554b9288a43f00ca2eefc3459c92720f9c8a1cb5cdd8415d3	\N	\N	desktop	en	2026-08-14 09:47:16.504093+02
3	/contact	4079bfa3d8edff9554b9288a43f00ca2eefc3459c92720f9c8a1cb5cdd8415d3	\N	\N	desktop	en	2026-08-14 09:47:21.570948+02
4	/services	4079bfa3d8edff9554b9288a43f00ca2eefc3459c92720f9c8a1cb5cdd8415d3	\N	\N	desktop	en	2026-08-14 09:47:33.64874+02
5	/clusters	4079bfa3d8edff9554b9288a43f00ca2eefc3459c92720f9c8a1cb5cdd8415d3	\N	\N	desktop	en	2026-08-14 09:47:41.064166+02
6	/	4079bfa3d8edff9554b9288a43f00ca2eefc3459c92720f9c8a1cb5cdd8415d3	\N	\N	desktop	en	2026-08-14 09:47:46.940487+02
7	/leadership/psf-board	4079bfa3d8edff9554b9288a43f00ca2eefc3459c92720f9c8a1cb5cdd8415d3	\N	\N	desktop	en	2026-08-14 09:47:54.369236+02
8	/leadership/staff-members	4079bfa3d8edff9554b9288a43f00ca2eefc3459c92720f9c8a1cb5cdd8415d3	\N	\N	desktop	en	2026-08-14 09:48:04.335982+02
9	/	0bcf16fe0b5f21f2414235a9a7e24b150b1b4e4aaadc4ff125b252f21d34e44f	\N	\N	desktop	en	2026-08-15 00:38:18.415939+02
10	/trade-missions	0bcf16fe0b5f21f2414235a9a7e24b150b1b4e4aaadc4ff125b252f21d34e44f	\N	\N	desktop	en	2026-08-15 00:38:33.850269+02
11	/trade-missions	0bcf16fe0b5f21f2414235a9a7e24b150b1b4e4aaadc4ff125b252f21d34e44f	\N	\N	desktop	en	2026-08-15 00:42:05.915475+02
12	/trade-missions/rwanda-to-brazil	0bcf16fe0b5f21f2414235a9a7e24b150b1b4e4aaadc4ff125b252f21d34e44f	\N	\N	desktop	en	2026-08-15 00:42:17.0146+02
13	/trade-missions/rwanda-to-brazil	0bcf16fe0b5f21f2414235a9a7e24b150b1b4e4aaadc4ff125b252f21d34e44f	\N	\N	desktop	en	2026-08-15 01:05:13.125265+02
14	/trade-missions/rwanda-to-brazil	0bcf16fe0b5f21f2414235a9a7e24b150b1b4e4aaadc4ff125b252f21d34e44f	\N	\N	desktop	en	2026-08-15 01:07:00.576374+02
15	/trade-missions	0bcf16fe0b5f21f2414235a9a7e24b150b1b4e4aaadc4ff125b252f21d34e44f	\N	\N	desktop	en	2026-08-15 01:07:14.350829+02
16	/connect	0bcf16fe0b5f21f2414235a9a7e24b150b1b4e4aaadc4ff125b252f21d34e44f	\N	\N	desktop	en	2026-08-15 01:13:26.848953+02
17	/connect/register	0bcf16fe0b5f21f2414235a9a7e24b150b1b4e4aaadc4ff125b252f21d34e44f	\N	\N	desktop	en	2026-08-15 01:13:31.251175+02
18	/connect/browse	0bcf16fe0b5f21f2414235a9a7e24b150b1b4e4aaadc4ff125b252f21d34e44f	\N	\N	desktop	en	2026-08-15 01:13:41.650472+02
19	/connect/browse	0bcf16fe0b5f21f2414235a9a7e24b150b1b4e4aaadc4ff125b252f21d34e44f	\N	\N	desktop	en	2026-08-15 01:30:39.783008+02
20	/connect/browse	0bcf16fe0b5f21f2414235a9a7e24b150b1b4e4aaadc4ff125b252f21d34e44f	\N	\N	desktop	en	2026-08-15 07:00:23.588983+02
\.


--
-- Data for Name: partners; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.partners (partner_id, slug, name, description_en, description_rw, description_fr, logo_path, website_url, category, display_order, is_active, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: site_announcements; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.site_announcements (announcement_id, announcement_type, layout_variant, title_en, title_rw, title_fr, subtitle_en, subtitle_rw, subtitle_fr, tagline_en, tagline_rw, tagline_fr, countdown_target_at, countdown_label_en, countdown_label_rw, countdown_label_fr, background_color, text_color, accent_color, icon_image_path, background_image_path, cta_label_en, cta_label_rw, cta_label_fr, cta_url, cta_open_in_new_tab, starts_at, ends_at, status, requires_super_admin, display_order, created_by_user_id, created_by_name_cached, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: trade_mission_registrations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.trade_mission_registrations (registration_id, mission_id, registrant_name, registrant_email, registrant_phone, company_name, job_title, industry, is_psf_member, psf_member_id, cluster_code, objectives, notes, status, confirmed_at, cancelled_at, source, ip_address, user_agent, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: trade_missions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.trade_missions (mission_id, mission_code, slug, title_en, title_rw, title_fr, summary_en, summary_rw, summary_fr, content_en, content_rw, content_fr, destination_country, destination_city, country_iso2, country_flag_emoji, departure_date, return_date, registration_deadline, max_participants, current_participants, lead_organizer_user_id, lead_organizer_name_cached, lead_organizer_email_cached, target_industries, target_cluster_codes, cover_image_path, gallery_images, registration_url, status, is_featured, is_publicly_visible, metadata, created_by_user_id, created_at, updated_at) FROM stdin;
\.


--
-- Name: ai_inquiries_inquiry_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.ai_inquiries_inquiry_id_seq', 1, false);


--
-- Name: article_categories_category_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.article_categories_category_id_seq', 1, false);


--
-- Name: articles_article_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.articles_article_id_seq', 1, false);


--
-- Name: associations_association_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.associations_association_id_seq', 1, false);


--
-- Name: banners_banner_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.banners_banner_id_seq', 1, false);


--
-- Name: bc_connection_requests_request_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.bc_connection_requests_request_id_seq', 1, false);


--
-- Name: bc_facilitators_facilitator_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.bc_facilitators_facilitator_id_seq', 1, false);


--
-- Name: bc_meetings_meeting_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.bc_meetings_meeting_id_seq', 1, false);


--
-- Name: bc_profile_photos_photo_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.bc_profile_photos_photo_id_seq', 1, false);


--
-- Name: bc_profiles_profile_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.bc_profiles_profile_id_seq', 1, false);


--
-- Name: bc_sectors_sector_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.bc_sectors_sector_id_seq', 16, true);


--
-- Name: bc_venues_venue_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.bc_venues_venue_id_seq', 7, true);


--
-- Name: cluster_leaders_leader_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.cluster_leaders_leader_id_seq', 1, false);


--
-- Name: clusters_cluster_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.clusters_cluster_id_seq', 1, false);


--
-- Name: events_event_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.events_event_id_seq', 1, false);


--
-- Name: galleries_gallery_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.galleries_gallery_id_seq', 1, false);


--
-- Name: gallery_items_item_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.gallery_items_item_id_seq', 1, false);


--
-- Name: inbox_messages_message_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.inbox_messages_message_id_seq', 1, false);


--
-- Name: newsletter_subscribers_subscriber_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.newsletter_subscribers_subscriber_id_seq', 1, false);


--
-- Name: newsletters_newsletter_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.newsletters_newsletter_id_seq', 1, false);


--
-- Name: page_views_view_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.page_views_view_id_seq', 20, true);


--
-- Name: partners_partner_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.partners_partner_id_seq', 1, false);


--
-- Name: site_announcements_announcement_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.site_announcements_announcement_id_seq', 1, false);


--
-- Name: trade_mission_registrations_registration_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.trade_mission_registrations_registration_id_seq', 1, false);


--
-- Name: trade_missions_mission_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.trade_missions_mission_id_seq', 1, false);


--
-- Name: ai_inquiries ai_inquiries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_inquiries
    ADD CONSTRAINT ai_inquiries_pkey PRIMARY KEY (inquiry_id);


--
-- Name: article_categories article_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article_categories
    ADD CONSTRAINT article_categories_pkey PRIMARY KEY (category_id);


--
-- Name: article_categories article_categories_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article_categories
    ADD CONSTRAINT article_categories_slug_key UNIQUE (slug);


--
-- Name: articles articles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_pkey PRIMARY KEY (article_id);


--
-- Name: articles articles_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_slug_key UNIQUE (slug);


--
-- Name: associations associations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.associations
    ADD CONSTRAINT associations_pkey PRIMARY KEY (association_id);


--
-- Name: banners banners_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT banners_pkey PRIMARY KEY (banner_id);


--
-- Name: bc_connection_requests bc_connection_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_connection_requests
    ADD CONSTRAINT bc_connection_requests_pkey PRIMARY KEY (request_id);


--
-- Name: bc_connection_requests bc_connection_requests_reference_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_connection_requests
    ADD CONSTRAINT bc_connection_requests_reference_code_key UNIQUE (reference_code);


--
-- Name: bc_connection_requests bc_connection_requests_response_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_connection_requests
    ADD CONSTRAINT bc_connection_requests_response_token_key UNIQUE (response_token);


--
-- Name: bc_facilitators bc_facilitators_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_facilitators
    ADD CONSTRAINT bc_facilitators_pkey PRIMARY KEY (facilitator_id);


--
-- Name: bc_facilitators bc_facilitators_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_facilitators
    ADD CONSTRAINT bc_facilitators_user_id_key UNIQUE (user_id);


--
-- Name: bc_meetings bc_meetings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_meetings
    ADD CONSTRAINT bc_meetings_pkey PRIMARY KEY (meeting_id);


--
-- Name: bc_meetings bc_meetings_reference_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_meetings
    ADD CONSTRAINT bc_meetings_reference_code_key UNIQUE (reference_code);


--
-- Name: bc_meetings bc_meetings_request_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_meetings
    ADD CONSTRAINT bc_meetings_request_id_key UNIQUE (request_id);


--
-- Name: bc_profile_photos bc_profile_photos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_profile_photos
    ADD CONSTRAINT bc_profile_photos_pkey PRIMARY KEY (photo_id);


--
-- Name: bc_profiles bc_profiles_manage_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_profiles
    ADD CONSTRAINT bc_profiles_manage_token_key UNIQUE (manage_token);


--
-- Name: bc_profiles bc_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_profiles
    ADD CONSTRAINT bc_profiles_pkey PRIMARY KEY (profile_id);


--
-- Name: bc_profiles bc_profiles_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_profiles
    ADD CONSTRAINT bc_profiles_slug_key UNIQUE (slug);


--
-- Name: bc_sectors bc_sectors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_sectors
    ADD CONSTRAINT bc_sectors_pkey PRIMARY KEY (sector_id);


--
-- Name: bc_sectors bc_sectors_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_sectors
    ADD CONSTRAINT bc_sectors_slug_key UNIQUE (slug);


--
-- Name: bc_venues bc_venues_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_venues
    ADD CONSTRAINT bc_venues_pkey PRIMARY KEY (venue_id);


--
-- Name: bc_venues bc_venues_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_venues
    ADD CONSTRAINT bc_venues_slug_key UNIQUE (slug);


--
-- Name: cluster_leaders cluster_leaders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cluster_leaders
    ADD CONSTRAINT cluster_leaders_pkey PRIMARY KEY (leader_id);


--
-- Name: clusters clusters_cluster_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clusters
    ADD CONSTRAINT clusters_cluster_code_key UNIQUE (cluster_code);


--
-- Name: clusters clusters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clusters
    ADD CONSTRAINT clusters_pkey PRIMARY KEY (cluster_id);


--
-- Name: clusters clusters_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clusters
    ADD CONSTRAINT clusters_slug_key UNIQUE (slug);


--
-- Name: events events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_pkey PRIMARY KEY (event_id);


--
-- Name: events events_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_slug_key UNIQUE (slug);


--
-- Name: galleries galleries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.galleries
    ADD CONSTRAINT galleries_pkey PRIMARY KEY (gallery_id);


--
-- Name: galleries galleries_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.galleries
    ADD CONSTRAINT galleries_slug_key UNIQUE (slug);


--
-- Name: gallery_items gallery_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gallery_items
    ADD CONSTRAINT gallery_items_pkey PRIMARY KEY (item_id);


--
-- Name: inbox_messages inbox_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inbox_messages
    ADD CONSTRAINT inbox_messages_pkey PRIMARY KEY (message_id);


--
-- Name: newsletter_subscribers newsletter_subscribers_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletter_subscribers
    ADD CONSTRAINT newsletter_subscribers_email_key UNIQUE (email);


--
-- Name: newsletter_subscribers newsletter_subscribers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletter_subscribers
    ADD CONSTRAINT newsletter_subscribers_pkey PRIMARY KEY (subscriber_id);


--
-- Name: newsletters newsletters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletters
    ADD CONSTRAINT newsletters_pkey PRIMARY KEY (newsletter_id);


--
-- Name: newsletters newsletters_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletters
    ADD CONSTRAINT newsletters_slug_key UNIQUE (slug);


--
-- Name: page_views page_views_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.page_views
    ADD CONSTRAINT page_views_pkey PRIMARY KEY (view_id);


--
-- Name: partners partners_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.partners
    ADD CONSTRAINT partners_pkey PRIMARY KEY (partner_id);


--
-- Name: partners partners_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.partners
    ADD CONSTRAINT partners_slug_key UNIQUE (slug);


--
-- Name: site_announcements site_announcements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_announcements
    ADD CONSTRAINT site_announcements_pkey PRIMARY KEY (announcement_id);


--
-- Name: trade_mission_registrations trade_mission_registrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trade_mission_registrations
    ADD CONSTRAINT trade_mission_registrations_pkey PRIMARY KEY (registration_id);


--
-- Name: trade_missions trade_missions_mission_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trade_missions
    ADD CONSTRAINT trade_missions_mission_code_key UNIQUE (mission_code);


--
-- Name: trade_missions trade_missions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trade_missions
    ADD CONSTRAINT trade_missions_pkey PRIMARY KEY (mission_id);


--
-- Name: trade_missions trade_missions_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trade_missions
    ADD CONSTRAINT trade_missions_slug_key UNIQUE (slug);


--
-- Name: idx_announcements_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_announcements_active ON public.site_announcements USING btree (starts_at, ends_at, status, display_order) WHERE ((status)::text = 'published'::text);


--
-- Name: idx_announcements_status_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_announcements_status_created ON public.site_announcements USING btree (status, created_at DESC);


--
-- Name: idx_announcements_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_announcements_type ON public.site_announcements USING btree (announcement_type, created_at DESC);


--
-- Name: idx_articles_author; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_articles_author ON public.articles USING btree (author_user_id);


--
-- Name: idx_articles_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_articles_category ON public.articles USING btree (category_id);


--
-- Name: idx_articles_featured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_articles_featured ON public.articles USING btree (is_featured, published_at DESC) WHERE (is_featured = true);


--
-- Name: idx_articles_status_published; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_articles_status_published ON public.articles USING btree (status, published_at DESC);


--
-- Name: idx_articles_tags; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_articles_tags ON public.articles USING gin (tags);


--
-- Name: idx_assoc_cluster_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_assoc_cluster_order ON public.associations USING btree (cluster_id, display_order);


--
-- Name: idx_assoc_featured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_assoc_featured ON public.associations USING btree (is_featured) WHERE (is_featured = true);


--
-- Name: idx_assoc_managed_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_assoc_managed_by ON public.associations USING btree (managed_by_user_id) WHERE (managed_by_user_id IS NOT NULL);


--
-- Name: idx_assoc_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_assoc_public ON public.associations USING btree (cluster_id, is_publicly_visible) WHERE ((is_publicly_visible = true) AND ((status)::text = 'active'::text));


--
-- Name: idx_banners_active_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_banners_active_order ON public.banners USING btree (is_active, display_order);


--
-- Name: idx_banners_placement_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_banners_placement_active ON public.banners USING btree (placement, is_active, display_order) WHERE (is_active = true);


--
-- Name: idx_banners_window; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_banners_window ON public.banners USING btree (starts_at, ends_at) WHERE (is_active = true);


--
-- Name: idx_categories_active_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_categories_active_order ON public.article_categories USING btree (is_active, display_order);


--
-- Name: idx_cluster_leaders_cluster_term; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cluster_leaders_cluster_term ON public.cluster_leaders USING btree (cluster_id, term_start DESC);


--
-- Name: idx_cluster_leaders_staff; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cluster_leaders_staff ON public.cluster_leaders USING btree (staff_user_id);


--
-- Name: idx_clusters_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clusters_slug ON public.clusters USING btree (slug);


--
-- Name: idx_clusters_status_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clusters_status_order ON public.clusters USING btree (status, display_order) WHERE ((status)::text = 'active'::text);


--
-- Name: idx_events_featured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_featured ON public.events USING btree (is_featured, starts_at DESC) WHERE (is_featured = true);


--
-- Name: idx_events_featured_starts; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_featured_starts ON public.events USING btree (is_featured, starts_at DESC) WHERE (is_featured = true);


--
-- Name: idx_events_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_public ON public.events USING btree (is_publicly_visible, status, start_at DESC) WHERE (is_publicly_visible = true);


--
-- Name: idx_events_public_starts; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_public_starts ON public.events USING btree (is_publicly_visible, status, starts_at DESC) WHERE (is_publicly_visible = true);


--
-- Name: idx_events_published; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_published ON public.events USING btree (published_at DESC) WHERE ((status)::text = 'published'::text);


--
-- Name: idx_events_series; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_series ON public.events USING btree (series) WHERE (series IS NOT NULL);


--
-- Name: idx_events_starts; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_starts ON public.events USING btree (starts_at DESC);


--
-- Name: idx_events_status_start; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_status_start ON public.events USING btree (status, start_at DESC);


--
-- Name: idx_events_status_starts; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_status_starts ON public.events USING btree (status, starts_at DESC);


--
-- Name: idx_events_type_start; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_type_start ON public.events USING btree (event_type, start_at DESC);


--
-- Name: idx_events_type_starts; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_events_type_starts ON public.events USING btree (event_type, starts_at DESC);


--
-- Name: idx_galleries_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_galleries_event ON public.galleries USING btree (event_id) WHERE (event_id IS NOT NULL);


--
-- Name: idx_galleries_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_galleries_status ON public.galleries USING btree (status, updated_at DESC);


--
-- Name: idx_gallery_items_gallery_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gallery_items_gallery_order ON public.gallery_items USING btree (gallery_id, display_order);


--
-- Name: idx_inbox_category_submitted; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inbox_category_submitted ON public.inbox_messages USING btree (category, submitted_at DESC);


--
-- Name: idx_inbox_service_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inbox_service_category ON public.inbox_messages USING btree (service_category, submitted_at DESC) WHERE (service_category IS NOT NULL);


--
-- Name: idx_inbox_status_submitted; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inbox_status_submitted ON public.inbox_messages USING btree (status, submitted_at DESC);


--
-- Name: idx_inbox_testimonial_approved; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inbox_testimonial_approved ON public.inbox_messages USING btree (is_testimonial_approved, submitted_at DESC) WHERE (is_testimonial_approved = true);


--
-- Name: idx_inbox_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inbox_unread ON public.inbox_messages USING btree (submitted_at DESC) WHERE ((status)::text = 'new'::text);


--
-- Name: idx_newsletter_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_newsletter_active ON public.newsletter_subscribers USING btree (status, created_at DESC) WHERE ((status)::text = 'active'::text);


--
-- Name: idx_newsletter_categories; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_newsletter_categories ON public.newsletter_subscribers USING gin (categories);


--
-- Name: idx_newsletter_email_lower; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_newsletter_email_lower ON public.newsletter_subscribers USING btree (lower((email)::text));


--
-- Name: idx_newsletter_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_newsletter_status ON public.newsletter_subscribers USING btree (status);


--
-- Name: idx_newsletter_unsub_token; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_newsletter_unsub_token ON public.newsletter_subscribers USING btree (unsubscribe_token);


--
-- Name: idx_newsletters_featured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_newsletters_featured ON public.newsletters USING btree (is_featured, publication_month DESC) WHERE (is_featured = true);


--
-- Name: idx_newsletters_published_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_newsletters_published_at ON public.newsletters USING btree (published_at DESC) WHERE ((status)::text = 'published'::text);


--
-- Name: idx_newsletters_status_pubmonth; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_newsletters_status_pubmonth ON public.newsletters USING btree (status, publication_month DESC);


--
-- Name: idx_partners_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_partners_active ON public.partners USING btree (is_active) WHERE (is_active = true);


--
-- Name: idx_partners_category_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_partners_category_order ON public.partners USING btree (category, display_order);


--
-- Name: idx_tm_clusters; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tm_clusters ON public.trade_missions USING gin (target_cluster_codes);


--
-- Name: idx_tm_country; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tm_country ON public.trade_missions USING btree (country_iso2);


--
-- Name: idx_tm_industries; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tm_industries ON public.trade_missions USING gin (target_industries);


--
-- Name: idx_tm_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tm_public ON public.trade_missions USING btree (is_publicly_visible, status, departure_date DESC) WHERE ((is_publicly_visible = true) AND ((status)::text = ANY ((ARRAY['open'::character varying, 'closed'::character varying, 'completed'::character varying])::text[])));


--
-- Name: idx_tm_status_dates; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tm_status_dates ON public.trade_missions USING btree (status, departure_date DESC);


--
-- Name: idx_tmr_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tmr_email ON public.trade_mission_registrations USING btree (lower((registrant_email)::text));


--
-- Name: idx_tmr_mission; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tmr_mission ON public.trade_mission_registrations USING btree (mission_id, status, created_at DESC);


--
-- Name: idx_views_country; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_views_country ON public.page_views USING btree (country_code, viewed_at DESC) WHERE (country_code IS NOT NULL);


--
-- Name: idx_views_dedup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_views_dedup ON public.page_views USING btree (session_id_hash, path, viewed_at DESC);


--
-- Name: idx_views_path_viewed_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_views_path_viewed_at ON public.page_views USING btree (path, viewed_at DESC);


--
-- Name: idx_views_ua_class; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_views_ua_class ON public.page_views USING btree (user_agent_class, viewed_at DESC);


--
-- Name: idx_views_viewed_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_views_viewed_at ON public.page_views USING btree (viewed_at DESC);


--
-- Name: ix_ai_inquiries_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_ai_inquiries_created ON public.ai_inquiries USING btree (created_at DESC);


--
-- Name: ix_ai_inquiries_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_ai_inquiries_status ON public.ai_inquiries USING btree (status);


--
-- Name: ix_bc_meet_starts; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_meet_starts ON public.bc_meetings USING btree (starts_at);


--
-- Name: ix_bc_meet_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_meet_status ON public.bc_meetings USING btree (status);


--
-- Name: ix_bc_meet_venue_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_meet_venue_time ON public.bc_meetings USING btree (venue_id, starts_at, ends_at);


--
-- Name: ix_bc_photos_profile; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_photos_profile ON public.bc_profile_photos USING btree (profile_id, display_order);


--
-- Name: ix_bc_profiles_cluster; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_profiles_cluster ON public.bc_profiles USING btree (cluster);


--
-- Name: ix_bc_profiles_country; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_profiles_country ON public.bc_profiles USING btree (country);


--
-- Name: ix_bc_profiles_exhibitor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_profiles_exhibitor ON public.bc_profiles USING btree (is_exhibitor);


--
-- Name: ix_bc_profiles_external; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_profiles_external ON public.bc_profiles USING btree (external_ref);


--
-- Name: ix_bc_profiles_featured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_profiles_featured ON public.bc_profiles USING btree (is_featured);


--
-- Name: ix_bc_profiles_sector; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_profiles_sector ON public.bc_profiles USING btree (sector_id);


--
-- Name: ix_bc_profiles_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_profiles_status ON public.bc_profiles USING btree (status);


--
-- Name: ix_bc_profiles_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_profiles_type ON public.bc_profiles USING btree (profile_type);


--
-- Name: ix_bc_req_requester; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_req_requester ON public.bc_connection_requests USING btree (requester_id);


--
-- Name: ix_bc_req_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_req_status ON public.bc_connection_requests USING btree (status);


--
-- Name: ix_bc_req_target; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bc_req_target ON public.bc_connection_requests USING btree (target_id);


--
-- Name: ix_events_event_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_events_event_type ON public.events USING btree (event_type);


--
-- Name: ix_events_featured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_events_featured ON public.events USING btree (is_featured);


--
-- Name: ix_events_series; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_events_series ON public.events USING btree (series);


--
-- Name: uq_cluster_one_current_leader; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_cluster_one_current_leader ON public.cluster_leaders USING btree (cluster_id) WHERE (is_current = true);


--
-- Name: site_announcements trg_announcements_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_announcements_updated_at BEFORE UPDATE ON public.site_announcements FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: articles trg_articles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_articles_updated_at BEFORE UPDATE ON public.articles FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: associations trg_associations_stamp_timestamps; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_associations_stamp_timestamps BEFORE INSERT OR UPDATE ON public.associations FOR EACH ROW EXECUTE FUNCTION public.trigger_stamp_timestamps();


--
-- Name: banners trg_banners_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_banners_updated_at BEFORE UPDATE ON public.banners FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: article_categories trg_categories_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON public.article_categories FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: cluster_leaders trg_cluster_leaders_stamp_timestamps; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_cluster_leaders_stamp_timestamps BEFORE INSERT OR UPDATE ON public.cluster_leaders FOR EACH ROW EXECUTE FUNCTION public.trigger_stamp_timestamps();


--
-- Name: clusters trg_clusters_stamp_timestamps; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_clusters_stamp_timestamps BEFORE INSERT OR UPDATE ON public.clusters FOR EACH ROW EXECUTE FUNCTION public.trigger_stamp_timestamps();


--
-- Name: events trg_events_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_events_updated_at BEFORE UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: galleries trg_galleries_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_galleries_updated_at BEFORE UPDATE ON public.galleries FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: inbox_messages trg_inbox_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_inbox_updated_at BEFORE UPDATE ON public.inbox_messages FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: newsletter_subscribers trg_newsletter_subscribers_stamp_timestamps; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_newsletter_subscribers_stamp_timestamps BEFORE INSERT OR UPDATE ON public.newsletter_subscribers FOR EACH ROW EXECUTE FUNCTION public.trigger_stamp_timestamps();


--
-- Name: newsletters trg_newsletters_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_newsletters_updated_at BEFORE UPDATE ON public.newsletters FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: partners trg_partners_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_partners_updated_at BEFORE UPDATE ON public.partners FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: trade_mission_registrations trg_trade_mission_registrations_stamp_timestamps; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_trade_mission_registrations_stamp_timestamps BEFORE INSERT OR UPDATE ON public.trade_mission_registrations FOR EACH ROW EXECUTE FUNCTION public.trigger_stamp_timestamps();


--
-- Name: trade_missions trg_trade_missions_stamp_timestamps; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_trade_missions_stamp_timestamps BEFORE INSERT OR UPDATE ON public.trade_missions FOR EACH ROW EXECUTE FUNCTION public.trigger_stamp_timestamps();


--
-- Name: articles articles_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.article_categories(category_id) ON DELETE SET NULL;


--
-- Name: associations associations_cluster_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.associations
    ADD CONSTRAINT associations_cluster_id_fkey FOREIGN KEY (cluster_id) REFERENCES public.clusters(cluster_id) ON DELETE RESTRICT;


--
-- Name: bc_connection_requests bc_connection_requests_preferred_venue_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_connection_requests
    ADD CONSTRAINT bc_connection_requests_preferred_venue_id_fkey FOREIGN KEY (preferred_venue_id) REFERENCES public.bc_venues(venue_id) ON DELETE SET NULL;


--
-- Name: bc_connection_requests bc_connection_requests_requester_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_connection_requests
    ADD CONSTRAINT bc_connection_requests_requester_id_fkey FOREIGN KEY (requester_id) REFERENCES public.bc_profiles(profile_id) ON DELETE CASCADE;


--
-- Name: bc_connection_requests bc_connection_requests_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_connection_requests
    ADD CONSTRAINT bc_connection_requests_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.bc_profiles(profile_id) ON DELETE CASCADE;


--
-- Name: bc_meetings bc_meetings_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_meetings
    ADD CONSTRAINT bc_meetings_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.bc_connection_requests(request_id) ON DELETE CASCADE;


--
-- Name: bc_meetings bc_meetings_venue_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_meetings
    ADD CONSTRAINT bc_meetings_venue_id_fkey FOREIGN KEY (venue_id) REFERENCES public.bc_venues(venue_id) ON DELETE SET NULL;


--
-- Name: bc_profile_photos bc_profile_photos_profile_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_profile_photos
    ADD CONSTRAINT bc_profile_photos_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.bc_profiles(profile_id) ON DELETE CASCADE;


--
-- Name: bc_profiles bc_profiles_sector_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bc_profiles
    ADD CONSTRAINT bc_profiles_sector_id_fkey FOREIGN KEY (sector_id) REFERENCES public.bc_sectors(sector_id) ON DELETE SET NULL;


--
-- Name: cluster_leaders cluster_leaders_cluster_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cluster_leaders
    ADD CONSTRAINT cluster_leaders_cluster_id_fkey FOREIGN KEY (cluster_id) REFERENCES public.clusters(cluster_id) ON DELETE CASCADE;


--
-- Name: galleries galleries_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.galleries
    ADD CONSTRAINT galleries_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.events(event_id) ON DELETE SET NULL;


--
-- Name: gallery_items gallery_items_gallery_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gallery_items
    ADD CONSTRAINT gallery_items_gallery_id_fkey FOREIGN KEY (gallery_id) REFERENCES public.galleries(gallery_id) ON DELETE CASCADE;


--
-- Name: inbox_messages inbox_messages_service_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inbox_messages
    ADD CONSTRAINT inbox_messages_service_event_id_fkey FOREIGN KEY (service_event_id) REFERENCES public.events(event_id) ON DELETE SET NULL;


--
-- Name: trade_mission_registrations trade_mission_registrations_mission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trade_mission_registrations
    ADD CONSTRAINT trade_mission_registrations_mission_id_fkey FOREIGN KEY (mission_id) REFERENCES public.trade_missions(mission_id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict SaZf01IqiHdYFFPlGVPM2lyrab1SHLKlZH3ZQc0jua98aWDmiOFL4aouZrUsL8J

