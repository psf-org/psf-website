--
-- PostgreSQL database dump
--

\restrict b9iUe7RKBdMKBgeBkueTgszxnMi95sGWYlb4I8WgttQxKRtlDH0lCg4WpUnTmrz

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
-- Name: citext; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS citext WITH SCHEMA public;


--
-- Name: EXTENSION citext; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION citext IS 'data type for case-insensitive character strings';


--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


--
-- Name: trigger_set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trigger_set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = now();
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
    -- INSERT: set created_at if missing, always set updated_at
    IF (TG_OP = 'INSERT') THEN
        IF NEW.created_at IS NULL THEN
            NEW.created_at = NOW();
        END IF;
        NEW.updated_at = NOW();
    -- UPDATE: bump updated_at on every row change
    ELSIF (TG_OP = 'UPDATE') THEN
        NEW.updated_at = NOW();
    END IF;
    RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.accounts (
    user_id bigint NOT NULL,
    username character varying(100) NOT NULL,
    firstname character varying(150) NOT NULL,
    lastname character varying(150) NOT NULL,
    full_name character varying(301) GENERATED ALWAYS AS ((((firstname)::text || ' '::text) || (lastname)::text)) STORED,
    gender character varying(15) DEFAULT 'unspecified'::character varying NOT NULL,
    telephone character varying(20) NOT NULL,
    email public.citext NOT NULL,
    email_verified_at timestamp with time zone,
    position_code character varying(6),
    role_code character varying(5) NOT NULL,
    department_code character varying(5),
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    password_hash character varying(255) NOT NULL,
    password_changed_at timestamp with time zone,
    must_change_password boolean DEFAULT true NOT NULL,
    biography text DEFAULT ''::text NOT NULL,
    profile_photo_path character varying(500),
    join_date date,
    is_public_visible boolean DEFAULT false NOT NULL,
    ai_indexable boolean DEFAULT false NOT NULL,
    preferred_locale character varying(5) DEFAULT 'en'::character varying NOT NULL,
    last_login_at timestamp with time zone,
    last_login_ip inet,
    failed_login_count integer DEFAULT 0 NOT NULL,
    locked_until timestamp with time zone,
    deactivated_at timestamp with time zone,
    deactivated_by_user_id bigint,
    deactivation_reason text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_gender CHECK (((gender)::text = ANY ((ARRAY['male'::character varying, 'female'::character varying, 'unspecified'::character varying])::text[]))),
    CONSTRAINT chk_locale CHECK (((preferred_locale)::text = ANY ((ARRAY['en'::character varying, 'rw'::character varying, 'fr'::character varying])::text[]))),
    CONSTRAINT chk_status CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'active'::character varying, 'inactive'::character varying, 'suspended'::character varying, 'archived'::character varying])::text[]))),
    CONSTRAINT chk_telephone CHECK (((telephone)::text ~ '^\+?[0-9]{9,15}$'::text))
);


--
-- Name: accounts_info; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.accounts_info (
    info_id bigint NOT NULL,
    account_id bigint NOT NULL,
    private_email public.citext,
    phone_line2 character varying(20),
    birthday date,
    nid_number character varying(16),
    passport_number character varying(20),
    nationality character varying(50) DEFAULT 'Rwandan'::character varying NOT NULL,
    marital_status character varying(20),
    address_line1 character varying(255),
    address_line2 character varying(255),
    city character varying(100),
    province character varying(50),
    country character varying(50) DEFAULT 'Rwanda'::character varying NOT NULL,
    emergency_contact_name character varying(200),
    emergency_contact_phone character varying(20),
    emergency_contact_relationship character varying(50),
    blood_type character varying(5),
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_blood CHECK (((blood_type IS NULL) OR ((blood_type)::text = ANY ((ARRAY['A+'::character varying, 'A-'::character varying, 'B+'::character varying, 'B-'::character varying, 'AB+'::character varying, 'AB-'::character varying, 'O+'::character varying, 'O-'::character varying])::text[])))),
    CONSTRAINT chk_marital CHECK (((marital_status IS NULL) OR ((marital_status)::text = ANY ((ARRAY['single'::character varying, 'married'::character varying, 'divorced'::character varying, 'widowed'::character varying, 'prefer_not_say'::character varying])::text[]))))
);


--
-- Name: accounts_info_info_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.accounts_info_info_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: accounts_info_info_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.accounts_info_info_id_seq OWNED BY public.accounts_info.info_id;


--
-- Name: accounts_user_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.accounts_user_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: accounts_user_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.accounts_user_id_seq OWNED BY public.accounts.user_id;


--
-- Name: alembic_version; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alembic_version (
    version_num character varying(32) NOT NULL
);


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    log_id bigint NOT NULL,
    user_id bigint,
    action_type character varying(50) NOT NULL,
    entity_type character varying(50) NOT NULL,
    entity_id character varying(100),
    before_state jsonb,
    after_state jsonb,
    ip_address inet,
    user_agent text,
    session_id bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    occurred_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: audit_logs_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_logs_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_logs_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.audit_logs_log_id_seq OWNED BY public.audit_logs.log_id;


--
-- Name: clusters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clusters (
    cluster_id bigint NOT NULL,
    cluster_name character varying(200) NOT NULL,
    cluster_slug character varying(50) NOT NULL,
    cluster_description text DEFAULT ''::text NOT NULL,
    cluster_leader_user_id bigint,
    display_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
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
-- Name: departments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.departments (
    department_code character varying(5) NOT NULL,
    department_name character varying(200) NOT NULL,
    department_acronym character varying(10) NOT NULL,
    department_description text DEFAULT ''::text NOT NULL,
    parent_department_code character varying(5),
    is_active boolean DEFAULT true NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: employment_timeline; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employment_timeline (
    timeline_id bigint NOT NULL,
    user_id bigint NOT NULL,
    position_code character varying(6) NOT NULL,
    department_code character varying(5) NOT NULL,
    role_code character varying(5) NOT NULL,
    started_at date NOT NULL,
    ended_at date,
    change_reason character varying(50),
    is_visible_on_profile boolean DEFAULT true NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by_user_id bigint,
    CONSTRAINT chk_timeline_dates CHECK (((ended_at IS NULL) OR (ended_at >= started_at))),
    CONSTRAINT chk_timeline_reason CHECK (((change_reason IS NULL) OR ((change_reason)::text = ANY ((ARRAY['hired'::character varying, 'promotion'::character varying, 'transfer'::character varying, 'demotion'::character varying, 'rotation'::character varying, 'contract_end'::character varying, 'retirement'::character varying, 'termination'::character varying, 'resignation'::character varying, 'other'::character varying])::text[]))))
);


--
-- Name: employment_timeline_timeline_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.employment_timeline_timeline_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: employment_timeline_timeline_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.employment_timeline_timeline_id_seq OWNED BY public.employment_timeline.timeline_id;


--
-- Name: login_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.login_attempts (
    attempt_id bigint NOT NULL,
    email character varying(150) NOT NULL,
    user_id bigint,
    ip_address inet,
    user_agent text,
    success boolean NOT NULL,
    failure_reason character varying(100),
    attempted_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: login_attempts_attempt_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.login_attempts_attempt_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: login_attempts_attempt_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.login_attempts_attempt_id_seq OWNED BY public.login_attempts.attempt_id;


--
-- Name: otp_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.otp_codes (
    otp_id bigint NOT NULL,
    user_id bigint NOT NULL,
    purpose character varying(30) NOT NULL,
    code_hash character varying(255) NOT NULL,
    delivery_channel character varying(20) DEFAULT 'sms'::character varying NOT NULL,
    delivered_to character varying(150),
    attempts integer DEFAULT 0 NOT NULL,
    max_attempts integer DEFAULT 5 NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone,
    ip_address inet,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_otp_channel CHECK (((delivery_channel)::text = ANY ((ARRAY['sms'::character varying, 'email'::character varying, 'whatsapp'::character varying])::text[]))),
    CONSTRAINT chk_otp_purpose CHECK (((purpose)::text = ANY ((ARRAY['login'::character varying, 'password_reset'::character varying, 'phone_verify'::character varying, 'email_verify'::character varying, 'sensitive_action'::character varying])::text[])))
);


--
-- Name: otp_codes_otp_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.otp_codes_otp_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: otp_codes_otp_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.otp_codes_otp_id_seq OWNED BY public.otp_codes.otp_id;


--
-- Name: password_resets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.password_resets (
    reset_id bigint NOT NULL,
    user_id bigint NOT NULL,
    token_hash character varying(255) NOT NULL,
    requested_ip inet,
    requested_user_agent text,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    used_ip inet,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: password_resets_reset_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.password_resets_reset_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: password_resets_reset_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.password_resets_reset_id_seq OWNED BY public.password_resets.reset_id;


--
-- Name: positions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.positions (
    position_code character varying(6) NOT NULL,
    position_name character varying(200) NOT NULL,
    position_acronym character varying(10) DEFAULT ''::character varying NOT NULL,
    position_description text DEFAULT ''::text NOT NULL,
    position_status character varying(20) DEFAULT 'Active'::character varying NOT NULL,
    default_department_code character varying(5),
    default_role_code character varying(5),
    hierarchy_level integer DEFAULT 5 NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_position_hierarchy CHECK (((hierarchy_level >= 1) AND (hierarchy_level <= 10))),
    CONSTRAINT chk_position_status CHECK (((position_status)::text = ANY ((ARRAY['Active'::character varying, 'Inactive'::character varying, 'Vacant'::character varying, 'Deprecated'::character varying])::text[])))
);


--
-- Name: privileges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.privileges (
    privilege_id bigint NOT NULL,
    privilege_name character varying(100) NOT NULL,
    privilege_description text DEFAULT ''::text NOT NULL,
    category character varying(50) DEFAULT 'general'::character varying NOT NULL,
    is_system_privilege boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: privileges_privilege_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.privileges_privilege_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: privileges_privilege_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.privileges_privilege_id_seq OWNED BY public.privileges.privilege_id;


--
-- Name: profile_photos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profile_photos (
    photo_id bigint NOT NULL,
    user_id bigint NOT NULL,
    file_path character varying(500) NOT NULL,
    file_name character varying(255) NOT NULL,
    mime_type character varying(50) NOT NULL,
    file_size_bytes integer NOT NULL,
    width_px integer,
    height_px integer,
    is_active boolean DEFAULT false NOT NULL,
    uploaded_at timestamp with time zone DEFAULT now() NOT NULL,
    uploaded_by_user_id bigint,
    archived_at timestamp with time zone,
    CONSTRAINT chk_photo_mime CHECK (((mime_type)::text = ANY ((ARRAY['image/jpeg'::character varying, 'image/png'::character varying, 'image/webp'::character varying])::text[]))),
    CONSTRAINT chk_photo_size CHECK (((file_size_bytes > 0) AND (file_size_bytes <= 5242880)))
);


--
-- Name: profile_photos_photo_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.profile_photos_photo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: profile_photos_photo_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.profile_photos_photo_id_seq OWNED BY public.profile_photos.photo_id;


--
-- Name: role_privileges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.role_privileges (
    rp_id bigint NOT NULL,
    role_code character varying(5) NOT NULL,
    privilege_id bigint NOT NULL,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    granted_by_user_id bigint
);


--
-- Name: role_privileges_rp_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.role_privileges_rp_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: role_privileges_rp_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.role_privileges_rp_id_seq OWNED BY public.role_privileges.rp_id;


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    role_code character varying(5) NOT NULL,
    role_name character varying(100) NOT NULL,
    role_description text DEFAULT ''::text NOT NULL,
    hierarchy_level integer DEFAULT 5 NOT NULL,
    is_system_role boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    parent_role_code character varying(5),
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT chk_role_hierarchy CHECK (((hierarchy_level >= 1) AND (hierarchy_level <= 10)))
);


--
-- Name: sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sessions (
    session_id bigint NOT NULL,
    user_id bigint NOT NULL,
    refresh_token_hash character varying(255) NOT NULL,
    device_label character varying(255),
    user_agent text,
    ip_address inet,
    issued_at timestamp with time zone DEFAULT now() NOT NULL,
    last_used_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    revoked_reason character varying(100),
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL
);


--
-- Name: sessions_session_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sessions_session_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sessions_session_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sessions_session_id_seq OWNED BY public.sessions.session_id;


--
-- Name: sms_campaign_recipients; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sms_campaign_recipients (
    recipient_id bigint NOT NULL,
    campaign_id bigint NOT NULL,
    phone_number character varying(20) NOT NULL,
    status character varying(20) DEFAULT 'queued'::character varying NOT NULL,
    error_message character varying(500),
    external_message_id character varying(100),
    credits_used integer DEFAULT 0 NOT NULL,
    sent_at timestamp with time zone,
    delivered_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_sms_phone_format CHECK (((phone_number)::text ~ '^[0-9]{9,15}$'::text)),
    CONSTRAINT chk_sms_recipient_status CHECK (((status)::text = ANY ((ARRAY['queued'::character varying, 'sending'::character varying, 'sent'::character varying, 'delivered'::character varying, 'failed'::character varying, 'invalid_phone'::character varying])::text[])))
);


--
-- Name: sms_campaign_recipients_recipient_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sms_campaign_recipients_recipient_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sms_campaign_recipients_recipient_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sms_campaign_recipients_recipient_id_seq OWNED BY public.sms_campaign_recipients.recipient_id;


--
-- Name: sms_campaigns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sms_campaigns (
    campaign_id bigint NOT NULL,
    name character varying(300) NOT NULL,
    message_body text NOT NULL,
    segment_count integer DEFAULT 1 NOT NULL,
    sender_user_id bigint NOT NULL,
    sender_name_cached character varying(300),
    total_recipients integer DEFAULT 0 NOT NULL,
    total_sent integer DEFAULT 0 NOT NULL,
    total_delivered integer DEFAULT 0 NOT NULL,
    total_failed integer DEFAULT 0 NOT NULL,
    credits_used integer DEFAULT 0 NOT NULL,
    cost_estimate_rwf numeric(12,2) DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    sent_at timestamp with time zone,
    completed_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_sms_campaign_status CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'queued'::character varying, 'sending'::character varying, 'completed'::character varying, 'failed'::character varying, 'cancelled'::character varying])::text[])))
);


--
-- Name: sms_campaigns_campaign_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sms_campaigns_campaign_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sms_campaigns_campaign_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sms_campaigns_campaign_id_seq OWNED BY public.sms_campaigns.campaign_id;


--
-- Name: translations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.translations (
    translation_id bigint NOT NULL,
    entity_type character varying(50) NOT NULL,
    entity_id character varying(100) NOT NULL,
    locale character varying(5) NOT NULL,
    field_name character varying(50) NOT NULL,
    translated_value text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by_user_id bigint,
    CONSTRAINT chk_translation_locale CHECK (((locale)::text = ANY ((ARRAY['en'::character varying, 'rw'::character varying, 'fr'::character varying])::text[])))
);


--
-- Name: translations_translation_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.translations_translation_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: translations_translation_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.translations_translation_id_seq OWNED BY public.translations.translation_id;


--
-- Name: user_activity; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_activity (
    activity_id bigint NOT NULL,
    user_id bigint NOT NULL,
    activity_type character varying(50) NOT NULL,
    description character varying(500),
    ip_address inet,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    occurred_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_activity_activity_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_activity_activity_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_activity_activity_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_activity_activity_id_seq OWNED BY public.user_activity.activity_id;


--
-- Name: accounts user_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts ALTER COLUMN user_id SET DEFAULT nextval('public.accounts_user_id_seq'::regclass);


--
-- Name: accounts_info info_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts_info ALTER COLUMN info_id SET DEFAULT nextval('public.accounts_info_info_id_seq'::regclass);


--
-- Name: audit_logs log_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs ALTER COLUMN log_id SET DEFAULT nextval('public.audit_logs_log_id_seq'::regclass);


--
-- Name: clusters cluster_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clusters ALTER COLUMN cluster_id SET DEFAULT nextval('public.clusters_cluster_id_seq'::regclass);


--
-- Name: employment_timeline timeline_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employment_timeline ALTER COLUMN timeline_id SET DEFAULT nextval('public.employment_timeline_timeline_id_seq'::regclass);


--
-- Name: login_attempts attempt_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_attempts ALTER COLUMN attempt_id SET DEFAULT nextval('public.login_attempts_attempt_id_seq'::regclass);


--
-- Name: otp_codes otp_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.otp_codes ALTER COLUMN otp_id SET DEFAULT nextval('public.otp_codes_otp_id_seq'::regclass);


--
-- Name: password_resets reset_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_resets ALTER COLUMN reset_id SET DEFAULT nextval('public.password_resets_reset_id_seq'::regclass);


--
-- Name: privileges privilege_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.privileges ALTER COLUMN privilege_id SET DEFAULT nextval('public.privileges_privilege_id_seq'::regclass);


--
-- Name: profile_photos photo_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_photos ALTER COLUMN photo_id SET DEFAULT nextval('public.profile_photos_photo_id_seq'::regclass);


--
-- Name: role_privileges rp_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_privileges ALTER COLUMN rp_id SET DEFAULT nextval('public.role_privileges_rp_id_seq'::regclass);


--
-- Name: sessions session_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions ALTER COLUMN session_id SET DEFAULT nextval('public.sessions_session_id_seq'::regclass);


--
-- Name: sms_campaign_recipients recipient_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sms_campaign_recipients ALTER COLUMN recipient_id SET DEFAULT nextval('public.sms_campaign_recipients_recipient_id_seq'::regclass);


--
-- Name: sms_campaigns campaign_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sms_campaigns ALTER COLUMN campaign_id SET DEFAULT nextval('public.sms_campaigns_campaign_id_seq'::regclass);


--
-- Name: translations translation_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.translations ALTER COLUMN translation_id SET DEFAULT nextval('public.translations_translation_id_seq'::regclass);


--
-- Name: user_activity activity_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_activity ALTER COLUMN activity_id SET DEFAULT nextval('public.user_activity_activity_id_seq'::regclass);


--
-- Data for Name: accounts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.accounts (user_id, username, firstname, lastname, gender, telephone, email, email_verified_at, position_code, role_code, department_code, status, password_hash, password_changed_at, must_change_password, biography, profile_photo_path, join_date, is_public_visible, ai_indexable, preferred_locale, last_login_at, last_login_ip, failed_login_count, locked_until, deactivated_at, deactivated_by_user_id, deactivation_reason, metadata, created_at, updated_at) FROM stdin;
1	gad	Gad	IRADUFASHA	male	250784557411	gadi@psf.org.rw	\N	PS100	R01	DP07	active	$argon2id$v=19$m=65536,t=3,p=4$KjfQm8/udTYKOb3IcEviYQ$Tj3TFktGw3pKp5gfLQtFWSaKYIb2U4i+8RI1AHYWbK4	\N	f		/uploads/avatars/1/5d3d001055583509.webp	2026-06-15	f	f	en	2026-08-15 00:38:48.992281+02	127.0.0.1	0	\N	\N	\N	\N	{}	2026-06-15 18:45:21.930311+02	2026-08-15 00:38:48.902744+02
8	cristiano.ronaldo	Chris	Ronald	male	+250786432200	cr7@psf.org.rw	\N	PS01	R09	DP07	inactive	$argon2id$v=19$m=65536,t=3,p=2$Gaub56+M5hueCZETWsQLXw$NftOOFMIdkRUMR15q2xXZXVeI7C4OF8sB1AFhImeYEU	2026-06-24 12:29:53.969742+02	t	Best Player in the world	\N	2000-06-24	f	f	en	\N	\N	0	\N	2026-06-24 12:32:10.912144+02	1	administrative	{}	2026-06-24 12:29:53.969742+02	2026-06-24 12:32:10.906831+02
10	francois.muneza	Francois	Muhawe	male	250784557008	francis@psf.org.rw	\N	BD01	R09	DP07	inactive	$argon2id$v=19$m=65536,t=3,p=2$xmZwCB9MISKJEJtaLK+H5g$+Z0sFwa6oAZN9wBMyzsiKfmdzf5b7gzKMTKmfmn7Rw8	2026-07-15 01:38:52.033699+02	f	Dear Lecturer, I hope this email finds you well.\nOn behalf of Group 1, I am pleased to submit our coursework assignment for the module Intellectual Property & Innovation. We have compiled our complete answers, along with our names and registration numbers, into the single document attached to this email. Thank you very much for your continuous guidance and support throughout this module. We look forward to your valuable feedback. Warm regards,	/uploads/avatars/10/3aff1c14fb1d6482.webp	2026-07-14	f	f	en	2026-07-15 01:38:00.504141+02	127.0.0.1	0	\N	\N	\N	\N	{}	2026-07-15 01:24:09.372757+02	2026-08-11 09:00:25.905386+02
11	annete.musabye	Annete	MUSABYE	female	250784557411	annet@psf.org.rw	\N	BD02	R07	DP08	inactive	$argon2id$v=19$m=65536,t=3,p=2$M8K7PR2UjxUyVQl23pC5Vg$uJ2E6NwT5n4ewsC1nMD9ViAB8TvSSfYpY35cem36gwU	2026-07-15 10:22:12.028859+02	t		\N	2026-07-15	f	f	en	\N	\N	0	\N	\N	\N	\N	{}	2026-07-15 09:48:19.22385+02	2026-08-11 09:00:25.905386+02
2	test_admin	Test	Admin	unspecified	250788111222	test_admin@psf.org.rw	\N	PS101	R02	DP07	inactive	$argon2id$v=19$m=65536,t=3,p=4$jfiHJoEDhYQ2jj/1VhhGug$FiajMin28s5frJ7dWNrTGrlw80L3rdKqCI/3EAHOhtA	\N	f		\N	2026-06-19	f	f	en	\N	\N	0	\N	\N	\N	\N	{}	2026-06-19 12:48:54.723848+02	2026-08-11 09:00:25.905386+02
4	test_staff	Test	Staff	unspecified	250788333444	test_staff@psf.org.rw	\N	PS17	R09	DP03	inactive	$argon2id$v=19$m=65536,t=3,p=4$jfiHJoEDhYQ2jj/1VhhGug$FiajMin28s5frJ7dWNrTGrlw80L3rdKqCI/3EAHOhtA	\N	f		\N	2026-06-19	f	f	en	\N	\N	0	\N	\N	\N	\N	{}	2026-06-19 12:48:54.723848+02	2026-08-11 09:00:25.905386+02
12	charles.nunez	Charles	Nunez	male	0782643322	charles@psf.org.rw	\N	BD03	R07	DP08	inactive	$argon2id$v=19$m=65536,t=3,p=2$jB5Q8HJeyKquiw2v3W0aZg$uL5rUbVBYFarE7/H+gOIDlP5HnxR4NOLEi1s8cLiZ0s	2026-07-15 10:02:28.171489+02	f	Apple‘s journey began in 1976 when it was founded by Steve Wozniak. Since its inception, Apple has continuously evolved, leaving an indelible mark on the computing and telecommunications landscape. As one of the most influential tech companies in history, Apple has embraced innovation and revolutionized the way we interact with technology. Apple‘s journey began in 1976 when it was founded by Steve Wozniak. Since its inception, Apple has continuously evolved, leaving an indelible mark on the computing and telecommunications landscape. As one of the most influential tech companies in history, Apple has embraced innovation and revolutionized the way we interact with technology.	/uploads/avatars/12/fa18682ce6136a4b.webp	2026-07-15	f	f	en	2026-07-15 10:01:04.701677+02	127.0.0.1	0	\N	\N	\N	\N	{}	2026-07-15 09:53:58.919951+02	2026-08-11 09:00:25.905386+02
7	bruno.fernandez	Bruno	Just	male	+250784557400	bruno.fernandez@psf.org.rw	\N	PS01	R09	DP07	inactive	$argon2id$v=19$m=65536,t=3,p=2$jW56XQ5jQXij8bu7/BVYlA$MjfAS3IXpchcmv92Mbjno1Roitu/TAh0AGlW/G0eaWU	\N	t		\N	2021-06-24	f	f	en	\N	\N	0	\N	\N	\N	\N	{}	2026-06-24 11:52:21.444232+02	2026-08-11 09:00:25.905386+02
3	test_editor	Test1	Editor	male	250788222333	test_editor@psf.org.rw	\N	PS22	R03	DP02	inactive	$argon2id$v=19$m=65536,t=3,p=4$jfiHJoEDhYQ2jj/1VhhGug$FiajMin28s5frJ7dWNrTGrlw80L3rdKqCI/3EAHOhtA	\N	f	Biography stuffs is this one	/uploads/avatars/3/d32fba1ea79287de.webp	2026-06-19	f	f	fr	2026-06-24 11:59:26.922783+02	127.0.0.1	0	\N	\N	\N	\N	{}	2026-06-19 12:48:54.723848+02	2026-08-11 09:00:25.905386+02
9	james.bryant	James	Bryant	male	250784557411	james@psf.org.rw	\N	PS01	R09	DP07	inactive	$argon2id$v=19$m=65536,t=3,p=2$Z68xlW5uHE7mXdVfpIsFTQ$lWaH3heL95/KOvw8yw18WVaX9NeazxRPIhYmGZmYrD0	2026-07-15 11:29:39.683577+02	t		\N	2026-07-14	f	f	en	\N	\N	0	\N	\N	\N	\N	{}	2026-07-14 17:38:57.930482+02	2026-08-11 09:00:25.905386+02
\.


--
-- Data for Name: accounts_info; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.accounts_info (info_id, account_id, private_email, phone_line2, birthday, nid_number, passport_number, nationality, marital_status, address_line1, address_line2, city, province, country, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, blood_type, metadata, created_at, updated_at) FROM stdin;
2	3	\N	\N	1999-06-10	\N	\N	Rwandan	single	\N	\N	\N	\N	Rwanda	\N	\N	\N	AB+	{}	2026-06-22 14:51:55.952647+02	2026-06-22 14:56:09.396988+02
1	1	\N	\N	\N	\N	\N	Rwandan	\N	\N	\N	\N	\N	Rwanda	James Rodri	0784557410	Brother	\N	{}	2026-06-15 18:45:21.930311+02	2026-06-22 16:51:08.282397+02
3	10	\N	\N	1994-11-11	\N	\N	Rwandan	divorced	Kicukiro	Gatenga	Kigali	EASTERN	Rwanda	UWAMARIYA Donatha	0784203222	Wife	B-	{}	2026-07-15 01:39:27.606203+02	2026-07-15 01:41:02.148991+02
4	12	apple@psf.org.rw	250780654330	2026-07-16	\N	\N	Rwandan	married	Kivu	Ngoga	Burera	Eastern	Rwanda	Xavier Danken	097654323222	Wife	B+	{}	2026-07-15 10:07:50.92831+02	2026-07-15 10:07:50.928317+02
\.


--
-- Data for Name: alembic_version; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.alembic_version (version_num) FROM stdin;
\.


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.audit_logs (log_id, user_id, action_type, entity_type, entity_id, before_state, after_state, ip_address, user_agent, session_id, metadata, occurred_at) FROM stdin;
1	1	login_success	account	1	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	1	{}	2026-08-11 09:38:50.610788+02
2	1	token_refreshed	session	2	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	2	{}	2026-08-11 09:52:50.678364+02
3	1	token_refreshed	session	3	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	3	{}	2026-08-11 10:06:50.748451+02
4	1	token_refreshed	session	4	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	4	{}	2026-08-11 10:20:50.783476+02
5	1	token_refreshed	session	5	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	5	{}	2026-08-11 10:34:51.767791+02
6	1	token_refreshed	session	6	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	6	{}	2026-08-11 10:49:23.851548+02
7	1	token_refreshed	session	7	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	7	{}	2026-08-11 11:03:24.613904+02
8	1	token_refreshed	session	8	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	8	{}	2026-08-11 11:17:25.25387+02
9	1	token_refreshed	session	9	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	9	{}	2026-08-11 11:31:25.942568+02
10	1	token_refreshed	session	10	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	10	{}	2026-08-11 11:45:26.027373+02
11	1	token_refreshed	session	11	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	11	{}	2026-08-11 12:12:09.907215+02
12	1	token_refreshed	session	12	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	12	{}	2026-08-11 12:26:09.970663+02
13	1	token_refreshed	session	13	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	13	{}	2026-08-11 12:40:10.648646+02
14	1	token_refreshed	session	14	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	14	{}	2026-08-11 12:54:11.15966+02
15	1	token_refreshed	session	15	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	15	{}	2026-08-11 13:08:11.187541+02
16	1	token_refreshed	session	16	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	16	{}	2026-08-11 13:22:12.036147+02
17	1	token_refreshed	session	17	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	17	{}	2026-08-11 13:36:12.572648+02
18	1	token_refreshed	session	18	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	18	{}	2026-08-11 13:50:12.622903+02
19	1	token_refreshed	session	19	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	19	{}	2026-08-11 14:04:12.685359+02
20	1	token_refreshed	session	20	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	20	{}	2026-08-11 14:18:13.207242+02
21	1	token_refreshed	session	21	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	21	{}	2026-08-11 14:32:13.390905+02
22	1	token_refreshed	session	22	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	22	{}	2026-08-11 14:46:13.45787+02
23	1	token_refreshed	session	23	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	23	{}	2026-08-11 15:00:13.688455+02
24	1	token_refreshed	session	24	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	24	{}	2026-08-11 15:14:13.746149+02
25	1	token_refreshed	session	25	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	25	{}	2026-08-11 19:48:57.354239+02
26	1	token_refreshed	session	26	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	26	{}	2026-08-11 20:02:57.45385+02
27	1	token_refreshed	session	27	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	27	{}	2026-08-11 20:16:57.504253+02
28	1	token_refreshed	session	28	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	28	{}	2026-08-11 20:30:57.571384+02
29	1	token_refreshed	session	29	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	29	{}	2026-08-11 20:44:58.343032+02
30	1	token_refreshed	session	30	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	30	{}	2026-08-11 20:58:58.37858+02
31	1	token_refreshed	session	31	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	31	{}	2026-08-11 21:12:58.433661+02
32	1	token_refreshed	session	32	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	32	{}	2026-08-11 21:26:58.498463+02
33	1	token_refreshed	session	33	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	33	{}	2026-08-11 21:40:58.573413+02
34	1	token_refreshed	session	34	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	34	{}	2026-08-11 21:54:58.645906+02
35	1	token_refreshed	session	35	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	35	{}	2026-08-11 22:08:58.711279+02
36	1	token_refreshed	session	36	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	36	{}	2026-08-11 22:22:58.790434+02
37	1	token_refreshed	session	37	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	37	{}	2026-08-11 22:36:58.865526+02
38	1	token_refreshed	session	38	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	38	{}	2026-08-11 22:50:58.936924+02
39	1	token_refreshed	session	39	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	39	{}	2026-08-12 05:50:47.494964+02
40	1	token_refreshed	session	40	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	40	{}	2026-08-12 06:34:24.998962+02
41	1	token_refreshed	session	41	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	41	{}	2026-08-12 07:04:14.572502+02
42	1	token_refreshed	session	42	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	42	{}	2026-08-12 07:18:14.607866+02
46	1	token_refreshed	session	46	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	46	{}	2026-08-12 08:42:43.874888+02
43	1	token_refreshed	session	43	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	43	{}	2026-08-12 08:00:04.624679+02
44	1	token_refreshed	session	44	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	44	{}	2026-08-12 08:20:49.650634+02
47	1	token_refreshed	session	47	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	47	{}	2026-08-12 09:45:16.989035+02
45	1	token_refreshed	session	45	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	45	{}	2026-08-12 08:28:43.768651+02
48	1	token_refreshed	session	48	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	48	{}	2026-08-12 09:59:17.063278+02
49	1	token_refreshed	session	49	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	49	{}	2026-08-12 10:13:17.623484+02
50	1	token_refreshed	session	50	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	50	{}	2026-08-12 10:27:22.22681+02
51	1	token_refreshed	session	51	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	51	{}	2026-08-12 10:41:22.572075+02
52	1	token_refreshed	session	52	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	52	{}	2026-08-12 12:06:58.251378+02
53	1	token_refreshed	session	53	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	53	{}	2026-08-12 12:20:58.315793+02
54	1	token_refreshed	session	54	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	54	{}	2026-08-12 12:35:22.456193+02
55	1	token_refreshed	session	55	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	55	{}	2026-08-12 15:57:43.61732+02
56	1	token_refreshed	session	56	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	56	{}	2026-08-12 16:47:21.422861+02
57	1	token_refreshed	session	57	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	57	{}	2026-08-12 17:01:21.48166+02
58	1	token_refreshed	session	58	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	58	{}	2026-08-12 17:30:40.930093+02
59	1	token_refreshed	session	59	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	59	{}	2026-08-12 17:50:03.861692+02
60	1	token_refreshed	session	60	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	60	{}	2026-08-12 18:04:05.647402+02
61	1	token_refreshed	session	61	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	61	{}	2026-08-12 19:13:57.8167+02
62	1	token_refreshed	session	62	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	62	{}	2026-08-12 19:27:58.187279+02
63	1	token_refreshed	session	63	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	63	{}	2026-08-13 08:32:26.923376+02
64	1	login_success	account	1	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	64	{}	2026-08-15 00:38:49.050588+02
65	1	token_refreshed	session	65	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	65	{}	2026-08-15 00:47:49.126995+02
66	1	token_refreshed	session	66	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	66	{}	2026-08-15 01:01:50.048102+02
67	1	token_refreshed	session	67	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	67	{}	2026-08-15 01:15:50.114008+02
68	1	token_refreshed	session	68	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	68	{}	2026-08-15 01:29:50.154869+02
69	1	token_refreshed	session	69	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	69	{}	2026-08-15 01:43:50.17096+02
70	1	token_refreshed	session	70	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	70	{}	2026-08-15 01:57:50.207027+02
71	1	token_refreshed	session	71	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	71	{}	2026-08-15 02:11:50.245185+02
72	1	token_refreshed	session	72	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	72	{}	2026-08-15 02:25:50.293453+02
73	1	token_refreshed	session	73	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	73	{}	2026-08-15 02:39:50.799979+02
74	1	token_refreshed	session	74	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	74	{}	2026-08-15 02:53:51.053364+02
75	1	token_refreshed	session	75	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	75	{}	2026-08-15 03:07:51.930715+02
76	1	token_refreshed	session	76	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	76	{}	2026-08-15 03:21:52.362112+02
77	1	token_refreshed	session	77	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	77	{}	2026-08-15 03:35:52.464177+02
78	1	token_refreshed	session	78	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	78	{}	2026-08-15 03:49:52.720794+02
79	1	token_refreshed	session	79	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	79	{}	2026-08-15 04:03:52.978303+02
80	1	token_refreshed	session	80	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	80	{}	2026-08-15 04:17:53.212472+02
81	1	token_refreshed	session	81	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	81	{}	2026-08-15 04:31:53.489447+02
82	1	token_refreshed	session	82	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	82	{}	2026-08-15 04:45:53.764255+02
83	1	token_refreshed	session	83	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	83	{}	2026-08-15 04:59:53.996872+02
84	1	token_refreshed	session	84	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	84	{}	2026-08-15 05:13:54.218284+02
85	1	token_refreshed	session	85	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	85	{}	2026-08-15 05:27:54.465444+02
86	1	token_refreshed	session	86	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	86	{}	2026-08-15 05:41:54.678314+02
87	1	token_refreshed	session	87	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	87	{}	2026-08-15 05:55:55.497611+02
88	1	token_refreshed	session	88	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	88	{}	2026-08-15 06:09:55.702232+02
90	1	token_refreshed	session	90	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	90	{}	2026-08-15 07:15:39.852981+02
92	1	token_refreshed	session	92	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	92	{}	2026-08-15 07:43:40.200742+02
94	1	token_refreshed	session	94	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	94	{}	2026-08-15 08:11:40.311767+02
96	1	token_refreshed	session	96	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	96	{}	2026-08-15 08:39:41.261239+02
98	1	token_refreshed	session	98	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	98	{}	2026-08-15 09:07:41.357602+02
100	1	token_refreshed	session	100	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	100	{}	2026-08-15 09:35:41.465039+02
102	1	token_refreshed	session	102	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	102	{}	2026-08-15 10:07:09.732768+02
89	1	token_refreshed	session	89	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	89	{}	2026-08-15 07:01:39.013475+02
91	1	token_refreshed	session	91	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	91	{}	2026-08-15 07:29:40.020161+02
93	1	token_refreshed	session	93	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	93	{}	2026-08-15 07:57:40.268536+02
95	1	token_refreshed	session	95	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	95	{}	2026-08-15 08:25:40.377068+02
97	1	token_refreshed	session	97	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	97	{}	2026-08-15 08:53:41.312522+02
99	1	token_refreshed	session	99	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	99	{}	2026-08-15 09:21:41.405335+02
101	1	token_refreshed	session	101	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	101	{}	2026-08-15 09:49:41.512493+02
103	1	token_refreshed	session	103	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	103	{}	2026-08-15 10:21:09.882588+02
104	1	token_refreshed	session	104	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	104	{}	2026-08-15 10:35:09.976699+02
105	1	token_refreshed	session	105	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	105	{}	2026-08-15 10:45:46.353544+02
106	1	token_refreshed	session	106	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	106	{}	2026-08-15 10:59:46.61078+02
107	1	token_refreshed	session	107	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	107	{}	2026-08-15 11:13:46.67244+02
108	1	token_refreshed	session	108	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	108	{}	2026-08-15 11:27:47.670157+02
109	1	token_refreshed	session	109	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	109	{}	2026-08-15 11:41:47.90715+02
110	1	token_refreshed	session	110	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	110	{}	2026-08-15 11:55:48.681132+02
111	1	token_refreshed	session	111	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	111	{}	2026-08-15 12:09:48.719256+02
112	1	token_refreshed	session	112	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	112	{}	2026-08-15 12:23:48.7584+02
113	1	token_refreshed	session	113	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	113	{}	2026-08-15 12:37:49.24675+02
114	1	token_refreshed	session	114	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	114	{}	2026-08-15 12:51:49.871334+02
115	1	token_refreshed	session	115	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	115	{}	2026-08-15 13:05:49.9521+02
116	1	token_refreshed	session	116	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	116	{}	2026-08-15 14:45:32.926099+02
117	1	token_refreshed	session	117	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	117	{}	2026-08-15 15:48:23.105283+02
118	1	token_refreshed	session	118	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	118	{}	2026-08-15 16:02:23.575053+02
119	1	token_refreshed	session	119	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	119	{}	2026-08-15 16:16:23.803824+02
120	1	token_refreshed	session	120	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	120	{}	2026-08-15 17:08:29.682883+02
121	1	token_refreshed	session	121	null	null	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	121	{}	2026-08-15 17:59:49.913441+02
\.


--
-- Data for Name: clusters; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.clusters (cluster_id, cluster_name, cluster_slug, cluster_description, cluster_leader_user_id, display_order, is_active, metadata, created_at, updated_at) FROM stdin;
1	Agriculture	agriculture	Companies working in agriculture and livestock, with focus on sustainable farming and food production	\N	1	t	{}	2026-06-15 18:38:55.670242+02	2026-06-15 18:38:55.670242+02
2	Industry	industry	Industrial and manufacturing sector	\N	2	t	{}	2026-06-15 18:38:55.670242+02	2026-06-15 18:38:55.670242+02
3	Service	service	Services sector including finance, healthcare, and technology	\N	3	t	{}	2026-06-15 18:38:55.670242+02	2026-06-15 18:38:55.670242+02
4	Trade	trade	Trade and commerce sector	\N	4	t	{}	2026-06-15 18:38:55.670242+02	2026-06-15 18:38:55.670242+02
5	Specialized	specialized	Specialized clusters and emerging sectors	\N	5	t	{}	2026-06-15 18:38:55.670242+02	2026-06-15 18:38:55.670242+02
\.


--
-- Data for Name: departments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.departments (department_code, department_name, department_acronym, department_description, parent_department_code, is_active, display_order, metadata, created_at, updated_at) FROM stdin;
DP01	CEO's Office	COF	Office of the Chief Executive Officer	\N	t	1	{}	2026-06-15 18:38:55.620111+02	2026-06-15 18:38:55.620111+02
DP02	Advocacy	ADV	Advocacy and Policy Department	\N	t	2	{}	2026-06-15 18:38:55.620111+02	2026-06-15 18:38:55.620111+02
DP03	Operations	OPS	Operations Department	\N	t	3	{}	2026-06-15 18:38:55.620111+02	2026-06-15 18:38:55.620111+02
DP04	Imanzi Business Institute	IBI	Business institute under PSF	\N	t	4	{}	2026-06-15 18:38:55.620111+02	2026-06-15 18:38:55.620111+02
DP05	Business Research Centre	BRC	Research arm of PSF	\N	t	5	{}	2026-06-15 18:38:55.620111+02	2026-06-15 18:38:55.620111+02
DP07	Information Technology	IT	IT, software, digitalization	\N	t	7	{}	2026-06-15 18:38:55.620111+02	2026-06-15 18:38:55.620111+02
DP06	None	NON	Unassigned department	\N	t	99	{}	2026-06-15 18:38:55.620111+02	2026-06-15 18:38:55.620111+02
DP08	Board	BRD		\N	t	8	{}	2026-06-23 15:59:38.154854+02	2026-07-15 09:45:21.80634+02
\.


--
-- Data for Name: employment_timeline; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.employment_timeline (timeline_id, user_id, position_code, department_code, role_code, started_at, ended_at, change_reason, is_visible_on_profile, notes, created_at, created_by_user_id) FROM stdin;
\.


--
-- Data for Name: login_attempts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.login_attempts (attempt_id, email, user_id, ip_address, user_agent, success, failure_reason, attempted_at) FROM stdin;
1	gadi@psf.org.rw	1	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	t	\N	2026-08-11 09:38:50.595012+02
2	gadi@psf.org.rw	1	127.0.0.1	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	t	\N	2026-08-15 00:38:49.015329+02
\.


--
-- Data for Name: otp_codes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.otp_codes (otp_id, user_id, purpose, code_hash, delivery_channel, delivered_to, attempts, max_attempts, expires_at, consumed_at, ip_address, created_at) FROM stdin;
\.


--
-- Data for Name: password_resets; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.password_resets (reset_id, user_id, token_hash, requested_ip, requested_user_agent, expires_at, used_at, used_ip, created_at) FROM stdin;
\.


--
-- Data for Name: positions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.positions (position_code, position_name, position_acronym, position_description, position_status, default_department_code, default_role_code, hierarchy_level, display_order, metadata, created_at, updated_at) FROM stdin;
PS06	Executive Director of IBI/PSF			Active	DP04	R08	3	6	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS07	Acting Director of Finance			Active	DP03	R05	3	7	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS12	Director of Policy Analysis			Active	DP02	R08	3	12	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS13	Director of SPIU			Active	DP03	R08	3	13	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS17	Accountant			Active	DP03	R09	5	17	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS18	Finance Officer			Active	DP03	R09	5	18	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS19	Legal Advisor			Active	DP01	R09	4	19	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS20	Head of Agriculture and Livestock Cluster			Active	DP02	R08	4	20	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS21	Head of Central Secretariat			Active	DP03	R08	4	21	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS22	Head of Communications and Marketing			Active	DP02	R08	4	22	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS23	Head of Employment and Labor Relations			Active	DP02	R08	4	23	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS24	Head of Expo Secretariat			Active	DP03	R08	4	24	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS25	Head of Industry Cluster			Active	DP02	R08	4	25	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS27	Head of Institutional Relations			Active	DP02	R08	4	27	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS28	Head of Logistics and Internal Services			Active	DP03	R08	4	28	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS29	Head of Membership and Golden Circle Coordination			Active	DP03	R08	4	29	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS30	Head of Monitoring and Evaluation	M&E		Active	DP03	R08	4	30	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS31	Head of PPD	PPD		Active	DP02	R08	4	31	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS32	Head of Procurement			Active	DP03	R08	4	32	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS33	Head of Provinces and Districts Coordination			Active	DP03	R08	4	33	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS34	Head of Quality Research Assurance			Active	DP05	R08	4	34	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS35	Head of Research Analysis			Active	DP05	R08	4	35	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS40	Provincial Coordinator @Kigali			Active	DP03	R10	5	40	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS41	Provincial Coordinator @Eastern			Active	DP03	R10	5	41	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS42	Provincial Coordinator @Northern			Active	DP03	R10	5	42	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS43	Provincial Coordinator @Southern			Active	DP03	R10	5	43	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS44	Provincial Coordinator @Western			Active	DP03	R10	5	44	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS70	District Manager @Bugesera	DM		Active	DP03	R11	6	70	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS71	District Manager @Burera	DM		Active	DP03	R11	6	71	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS72	District Manager @Gakenke	DM		Active	DP03	R11	6	72	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS73	District Manager @Gasabo	DM		Active	DP03	R11	6	73	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS74	District Manager @Gatsibo	DM		Active	DP03	R11	6	74	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS75	District Manager @Gicumbi	DM		Active	DP03	R11	6	75	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS76	District Manager @Gisagara	DM		Active	DP03	R11	6	76	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS77	District Manager @Huye	DM		Active	DP03	R11	6	77	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS78	District Manager @Kamonyi	DM		Active	DP03	R11	6	78	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS79	District Manager @Karongi	DM		Active	DP03	R11	6	79	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS80	District Manager @Kayonza	DM		Active	DP03	R11	6	80	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS81	District Manager @Kicukiro	DM		Active	DP03	R11	6	81	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS82	District Manager @Kirehe	DM		Active	DP03	R11	6	82	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS83	District Manager @Muhanga	DM		Active	DP03	R11	6	83	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS84	District Manager @Musanze	DM		Active	DP03	R11	6	84	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS85	District Manager @Ngoma	DM		Active	DP03	R11	6	85	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS86	District Manager @Ngororero	DM		Active	DP03	R11	6	86	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS87	District Manager @Nyabihu	DM		Active	DP03	R11	6	87	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS88	District Manager @Nyagatare	DM		Active	DP03	R11	6	88	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS89	District Manager @Nyamagabe	DM		Active	DP03	R11	6	89	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS90	District Manager @Nyamasheke	DM		Active	DP03	R11	6	90	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS91	District Manager @Nyanza	DM		Active	DP03	R11	6	91	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS92	District Manager @Nyarugenge	DM		Active	DP03	R11	6	92	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS93	District Manager @Nyaruguru	DM		Active	DP03	R11	6	93	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS94	District Manager @Rubavu	DM		Active	DP03	R11	6	94	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS95	District Manager @Ruhango	DM		Active	DP03	R11	6	95	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS96	District Manager @Rulindo	DM		Active	DP03	R11	6	96	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS97	District Manager @Rusizi	DM		Active	DP03	R11	6	97	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS98	District Manager @Rutsiro	DM		Active	DP03	R11	6	98	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS99	District Manager @Rwamagana	DM		Active	DP03	R11	6	99	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS100	Head of Software Development	HSD		Active	DP07	R02	4	100	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS101	Head of Digitalization	HDG		Active	DP07	R02	4	101	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS102	Head of Information Technology	HIT		Active	DP07	R02	4	102	{}	2026-06-15 18:38:55.656397+02	2026-06-15 18:38:55.656397+02
PS05	Executive Director of BRC/PSF	EBR		Active	DP05	R08	3	5	{}	2026-06-15 18:38:55.656397+02	2026-06-28 16:00:26.783915+02
PS01	Chief Executive Officer	CEO		Active	DP01	R06	1	1	{}	2026-06-15 18:38:55.656397+02	2026-07-16 08:56:49.658254+02
PS09	Director of Human Resources			Active	DP03	R08	3	1	{}	2026-06-15 18:38:55.656397+02	2026-07-16 08:56:49.658254+02
PS08	Director of Finance			Active	DP03	R05	3	2	{}	2026-06-15 18:38:55.656397+02	2026-07-16 08:56:49.658254+02
PS04	Executive Advisor to the CEO 1	ECE		Active	DP01	R08	3	4	{}	2026-06-15 18:38:55.656397+02	2026-06-23 16:11:08.269645+02
BD01	Chairperson	CHAIR		Active	\N	\N	1	1	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
BD02	Vice Chairperson I	VC1		Active	\N	\N	2	1	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
BD03	Vice Chairperson II	VC2		Active	\N	\N	2	2	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
BD04	Chairperson, Agriculture Cluster	CH-AGR		Active	\N	\N	3	1	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
BD05	Chairperson, Trade Cluster	CH-TRD		Active	\N	\N	3	2	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
BD06	Chairperson, Industry Cluster	CH-IND		Active	\N	\N	3	3	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
BD07	Chairperson, Service Cluster	CH-SRV		Active	\N	\N	3	4	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
BD08	Chairperson, Specialized Cluster	CH-SPC		Active	\N	\N	3	5	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
BD09	Board Expert	BEXP		Active	\N	\N	4	1	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
BD10	Board Member	BMEM		Active	\N	\N	4	2	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
BD11	Secretary to the Board	BSEC		Active	\N	\N	5	1	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
DR01	Director of Human Resources	DHR		Active	\N	\N	3	1	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
DR02	Director of Finance	DFIN		Active	\N	\N	3	2	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
DR03	Director of Operations	DOPS		Active	\N	\N	3	3	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
DR04	Director of Advocacy	DADV		Active	\N	\N	3	4	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
DR05	Director of Audit	DAUD		Active	\N	\N	3	5	{}	2026-07-15 14:06:30.24054+02	2026-07-15 14:06:30.24054+02
PS03	Chief Operating Officer	COO		Active	DP01	R06	2	1	{}	2026-06-15 18:38:55.656397+02	2026-07-16 08:56:49.658254+02
PS02	Chief Administrative Officer	CAO		Active	DP01	R06	2	2	{}	2026-06-15 18:38:55.656397+02	2026-07-16 08:56:49.658254+02
PS11	Director of Operations			Active	DP03	R08	3	3	{}	2026-06-15 18:38:55.656397+02	2026-07-16 08:56:49.658254+02
PS10	Director of Internal Audit			Active	DP03	R08	3	4	{}	2026-06-15 18:38:55.656397+02	2026-07-16 08:56:49.658254+02
PS15	Director of Trade and Business Development			Active	DP02	R08	3	5	{}	2026-06-15 18:38:55.656397+02	2026-07-16 08:56:49.658254+02
PS107	Chairperson	CPS		Inactive	\N	\N	1	1	{}	2026-07-15 01:23:03.832621+02	2026-08-11 06:33:02.327007+02
PS108	Vice-Chairperson1	VCP1		Inactive	\N	\N	2	1	{}	2026-07-15 09:43:04.977613+02	2026-08-11 06:33:02.327007+02
PS109	Vice-Chairperson2	VCP2		Inactive	\N	\N	2	0	{}	2026-07-15 09:44:32.508736+02	2026-08-11 06:33:02.327007+02
\.


--
-- Data for Name: privileges; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.privileges (privilege_id, privilege_name, privilege_description, category, is_system_privilege, created_at) FROM stdin;
1	position_manage	Create, edit, delete position records	admin	t	2026-06-15 18:38:55.628397+02
3	privilege_assign	Assign privileges to roles	admin	t	2026-06-15 18:38:55.628397+02
4	user_create	Create new user accounts	user	t	2026-06-15 18:38:55.628397+02
5	user_edit	Modify existing user accounts	user	t	2026-06-15 18:38:55.628397+02
6	user_manage	Activate and deactivate user accounts	user	t	2026-06-15 18:38:55.628397+02
7	board_doc_access	Access board documents	documents	f	2026-06-15 18:38:55.628397+02
8	hr_access	Human resources access	hr	f	2026-06-15 18:38:55.628397+02
9	post_create	Create posts and media items (gallery, carousel, etc.)	content	f	2026-06-15 18:38:55.628397+02
10	post_edit	Edit existing posts and media items	content	f	2026-06-15 18:38:55.628397+02
11	post_delete	Delete posts and media items	content	f	2026-06-15 18:38:55.628397+02
12	document_manage	Create, edit, delete PSF shared documents and publications	documents	f	2026-06-15 18:38:55.628397+02
13	membership_admin	Super user for all membership activities	membership	f	2026-06-15 18:38:55.628397+02
14	membership_editor	Assistant staff for membership activities	membership	f	2026-06-15 18:38:55.628397+02
15	service_manage	View and modify all services	services	f	2026-06-15 18:38:55.628397+02
16	event_manage	Create, view, update, delete events	events	f	2026-06-15 18:38:55.628397+02
17	report_generate	Generate reports from data	reports	f	2026-06-15 18:38:55.628397+02
18	api_access_grant	Provide access to API endpoints	api	t	2026-06-15 18:38:55.628397+02
19	api_access_get	Use specific API endpoints	api	f	2026-06-15 18:38:55.628397+02
20	security_audit	Read security-related data	security	t	2026-06-15 18:38:55.628397+02
21	log_view	View system logs	security	t	2026-06-15 18:38:55.628397+02
2	role_manage	View, create, edit, delete roles. Assign privileges to roles.	administration	t	2026-06-15 18:38:55.628397+02
23	inbox_manage	View and respond to public contact / suggestion / complaint submissions.	administration	t	2026-06-26 15:38:51.116656+02
24	sms_send	Compose and dispatch bulk SMS campaigns. View campaign history.	communications	t	2026-06-26 15:38:51.116656+02
28	announcement_manage	Create, edit, publish, and archive top-bar site announcements (Kwibuka, membership, expo, custom).	content	t	2026-06-28 10:03:23.014105+02
29	cluster_manage	Manage the 5 PSF clusters, their leadership timelines, and member associations.	content	t	2026-06-29 10:55:57.420581+02
30	post_publish	Publish and unpublish content (articles, galleries, events)	content	f	2026-07-06 12:49:57.464116+02
32	appointment_manage	Approve, schedule, and manage Business Connect meetings and profiles	general	f	2026-08-09 15:57:51.867969+02
33	appointment_view	View Business Connect profiles, requests, meetings, and reports	general	f	2026-08-09 15:57:51.867969+02
34	trade_mission_manage	Create, edit, and manage trade missions and registrations	content	f	2026-08-11 05:47:24.743134+02
\.


--
-- Data for Name: profile_photos; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.profile_photos (photo_id, user_id, file_path, file_name, mime_type, file_size_bytes, width_px, height_px, is_active, uploaded_at, uploaded_by_user_id, archived_at) FROM stdin;
\.


--
-- Data for Name: role_privileges; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.role_privileges (rp_id, role_code, privilege_id, granted_at, granted_by_user_id) FROM stdin;
1	R01	1	2026-06-15 18:38:55.631815+02	\N
2	R01	2	2026-06-15 18:38:55.631815+02	\N
3	R01	3	2026-06-15 18:38:55.631815+02	\N
4	R01	4	2026-06-15 18:38:55.631815+02	\N
5	R01	5	2026-06-15 18:38:55.631815+02	\N
6	R01	6	2026-06-15 18:38:55.631815+02	\N
7	R01	7	2026-06-15 18:38:55.631815+02	\N
8	R01	8	2026-06-15 18:38:55.631815+02	\N
9	R01	9	2026-06-15 18:38:55.631815+02	\N
10	R01	10	2026-06-15 18:38:55.631815+02	\N
11	R01	11	2026-06-15 18:38:55.631815+02	\N
12	R01	12	2026-06-15 18:38:55.631815+02	\N
13	R01	13	2026-06-15 18:38:55.631815+02	\N
14	R01	14	2026-06-15 18:38:55.631815+02	\N
15	R01	15	2026-06-15 18:38:55.631815+02	\N
16	R01	16	2026-06-15 18:38:55.631815+02	\N
17	R01	17	2026-06-15 18:38:55.631815+02	\N
18	R01	18	2026-06-15 18:38:55.631815+02	\N
19	R01	19	2026-06-15 18:38:55.631815+02	\N
20	R01	20	2026-06-15 18:38:55.631815+02	\N
21	R01	21	2026-06-15 18:38:55.631815+02	\N
34	R03	9	2026-06-15 18:38:55.644437+02	\N
35	R03	10	2026-06-15 18:38:55.644437+02	\N
36	R03	11	2026-06-15 18:38:55.644437+02	\N
37	R03	12	2026-06-15 18:38:55.644437+02	\N
38	R03	15	2026-06-15 18:38:55.644437+02	\N
39	R03	16	2026-06-15 18:38:55.644437+02	\N
40	R04	9	2026-06-15 18:38:55.646508+02	\N
41	R04	10	2026-06-15 18:38:55.646508+02	\N
42	R04	12	2026-06-15 18:38:55.646508+02	\N
43	R05	12	2026-06-15 18:38:55.648629+02	\N
44	R05	17	2026-06-15 18:38:55.648629+02	\N
45	R05	19	2026-06-15 18:38:55.648629+02	\N
46	R06	7	2026-06-15 18:38:55.650585+02	\N
47	R06	8	2026-06-15 18:38:55.650585+02	\N
48	R06	17	2026-06-15 18:38:55.650585+02	\N
49	R06	19	2026-06-15 18:38:55.650585+02	\N
50	R06	21	2026-06-15 18:38:55.650585+02	\N
51	R07	7	2026-06-15 18:38:55.652529+02	\N
52	R07	17	2026-06-15 18:38:55.652529+02	\N
53	R08	8	2026-06-15 18:38:55.654138+02	\N
54	R08	16	2026-06-15 18:38:55.654138+02	\N
55	R08	17	2026-06-15 18:38:55.654138+02	\N
57	R01	23	2026-06-26 15:38:51.116656+02	\N
58	R01	24	2026-06-26 15:38:51.116656+02	\N
60	R02	3	2026-06-28 07:18:29.929065+02	1
61	R02	4	2026-06-28 07:18:29.929065+02	1
62	R02	5	2026-06-28 07:18:29.929065+02	1
63	R02	6	2026-06-28 07:18:29.929065+02	1
64	R02	9	2026-06-28 07:18:29.929065+02	1
65	R02	10	2026-06-28 07:18:29.929065+02	1
66	R02	11	2026-06-28 07:18:29.929065+02	1
67	R02	12	2026-06-28 07:18:29.929065+02	1
68	R02	15	2026-06-28 07:18:29.929065+02	1
69	R02	16	2026-06-28 07:18:29.929065+02	1
70	R02	17	2026-06-28 07:18:29.929065+02	1
71	R02	19	2026-06-28 07:18:29.929065+02	1
72	R02	21	2026-06-28 07:18:29.929065+02	1
73	R02	23	2026-06-28 07:18:29.929065+02	1
74	R01	28	2026-06-28 10:03:23.014105+02	\N
75	R03	28	2026-06-28 10:03:23.014105+02	\N
80	R21	1	2026-06-28 23:30:36.520637+02	1
81	R21	7	2026-06-28 23:30:36.520637+02	1
82	R21	9	2026-06-28 23:30:36.520637+02	1
83	R21	11	2026-06-28 23:30:36.520637+02	1
84	R21	12	2026-06-28 23:30:36.520637+02	1
85	R21	28	2026-06-28 23:30:36.520637+02	1
86	R10	23	2026-06-28 23:55:22.997594+02	\N
87	R10	28	2026-06-28 23:55:22.997594+02	\N
88	R11	9	2026-06-28 23:55:22.997594+02	\N
89	R11	10	2026-06-28 23:55:22.997594+02	\N
90	R11	16	2026-06-28 23:55:22.997594+02	\N
91	R11	28	2026-06-28 23:55:22.997594+02	\N
92	R12	9	2026-06-28 23:55:22.997594+02	\N
93	R12	10	2026-06-28 23:55:22.997594+02	\N
94	R20	9	2026-06-28 23:55:22.997594+02	\N
95	R20	10	2026-06-28 23:55:22.997594+02	\N
96	R20	16	2026-06-28 23:55:22.997594+02	\N
97	R20	23	2026-06-28 23:55:22.997594+02	\N
98	R30	9	2026-06-28 23:55:22.997594+02	\N
99	R30	10	2026-06-28 23:55:22.997594+02	\N
100	R30	11	2026-06-28 23:55:22.997594+02	\N
101	R30	16	2026-06-28 23:55:22.997594+02	\N
102	R30	23	2026-06-28 23:55:22.997594+02	\N
103	R30	24	2026-06-28 23:55:22.997594+02	\N
104	R30	28	2026-06-28 23:55:22.997594+02	\N
105	R31	9	2026-06-28 23:55:22.997594+02	\N
106	R31	10	2026-06-28 23:55:22.997594+02	\N
107	R31	16	2026-06-28 23:55:22.997594+02	\N
108	R32	9	2026-06-28 23:55:22.997594+02	\N
109	R32	10	2026-06-28 23:55:22.997594+02	\N
110	R32	23	2026-06-28 23:55:22.997594+02	\N
111	R32	24	2026-06-28 23:55:22.997594+02	\N
112	R33	9	2026-06-28 23:55:22.997594+02	\N
113	R33	10	2026-06-28 23:55:22.997594+02	\N
114	R34	9	2026-06-28 23:55:22.997594+02	\N
115	R34	10	2026-06-28 23:55:22.997594+02	\N
116	R34	16	2026-06-28 23:55:22.997594+02	\N
117	R34	24	2026-06-28 23:55:22.997594+02	\N
118	R35	9	2026-06-28 23:55:22.997594+02	\N
119	R35	23	2026-06-28 23:55:22.997594+02	\N
120	R35	24	2026-06-28 23:55:22.997594+02	\N
121	R36	9	2026-06-28 23:55:22.997594+02	\N
122	R36	23	2026-06-28 23:55:22.997594+02	\N
123	R36	24	2026-06-28 23:55:22.997594+02	\N
124	R36	28	2026-06-28 23:55:22.997594+02	\N
125	R21	10	2026-06-28 23:55:22.997594+02	\N
126	R09	9	2026-06-28 23:55:22.997594+02	\N
127	R01	29	2026-06-29 10:55:57.420581+02	\N
128	R30	29	2026-06-29 10:55:57.420581+02	\N
129	R01	30	2026-07-06 12:49:57.464116+02	\N
130	R02	30	2026-07-06 12:49:57.464116+02	\N
131	R03	30	2026-07-06 12:49:57.464116+02	\N
135	R08	32	2026-08-09 15:57:51.867969+02	\N
136	R01	32	2026-08-09 15:57:51.867969+02	\N
137	R08	33	2026-08-09 15:57:51.867969+02	\N
138	R01	33	2026-08-09 15:57:51.867969+02	\N
139	R02	33	2026-08-09 15:57:51.867969+02	\N
140	R08	34	2026-08-11 05:47:24.743134+02	\N
141	R01	34	2026-08-11 05:47:24.743134+02	\N
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.roles (role_code, role_name, role_description, hierarchy_level, is_system_role, created_at, updated_at, is_active, parent_role_code, metadata) FROM stdin;
R04	content_editor	Reviews, edits, and approves content submissions	4	f	2026-06-15 18:38:55.625401+02	2026-06-15 18:38:55.625401+02	t	\N	{}
R05	finance_manager	Manages financial tasks and reports	3	f	2026-06-15 18:38:55.625401+02	2026-06-15 18:38:55.625401+02	t	\N	{}
R06	executive_level	All chiefs including CEO, CAO, and COO	2	f	2026-06-15 18:38:55.625401+02	2026-06-15 18:38:55.625401+02	t	\N	{}
R07	board_member	PSF Board member	2	f	2026-06-15 18:38:55.625401+02	2026-06-15 18:38:55.625401+02	t	\N	{}
R08	senior_manager	Senior management team member	3	f	2026-06-15 18:38:55.625401+02	2026-06-15 18:38:55.625401+02	t	\N	{}
R01	super_admin	Super administrator with all privileges	1	t	2026-06-15 18:38:55.625401+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R10	ceo_office	CEO Office staff — executive oversight	2	t	2026-06-15 18:38:55.625401+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R02	admin_limited	IT / system administrator (no role management)	3	t	2026-06-15 18:38:55.625401+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R11	chamber_president	Industry chamber president — writes about their chamber	4	t	2026-06-15 18:38:55.625401+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R20	district_manager	District office manager — regional content & events	5	t	2026-06-28 23:55:22.997594+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R03	editor	Content editor — create, edit, publish articles & banners	6	t	2026-06-15 18:38:55.625401+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R30	communications_officer	Communications & Marketing — full content / SMS / announcements	6	t	2026-06-28 23:55:22.997594+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R31	events_coordinator	Manages exhibitions, expos, and events	6	t	2026-06-28 23:55:22.997594+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R32	trade_mission_officer	Trade mission program coordination	6	t	2026-06-28 23:55:22.997594+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R33	advocacy_officer	Policy advocacy & private-sector dialogue	6	t	2026-06-28 23:55:22.997594+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R34	trainings_officer	Capacity building & trainings program	6	t	2026-06-28 23:55:22.997594+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R35	health_scheme_officer	Members' health insurance program officer	6	t	2026-06-28 23:55:22.997594+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R36	membership_officer	Member registration, renewals, retention	6	t	2026-06-28 23:55:22.997594+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R37	finance_officer	Finance / accounting (audit_view only, no content edit)	6	t	2026-06-28 23:55:22.997594+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R40	it_support	Technical support — audit access, no content edit	7	t	2026-06-28 23:55:22.997594+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R09	staff	Generic PSF staff account	8	t	2026-06-15 18:38:55.625401+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R99	viewer	Read-only viewer (analysts, observers)	10	t	2026-06-28 23:55:22.997594+02	2026-06-28 23:55:22.997594+02	t	\N	{}
R21	district_officer	District office support staff	6	t	2026-06-28 23:30:00.511841+02	2026-06-28 23:55:22.997594+02	t	R20	{}
R12	chamber_secretary	Industry chamber secretary — supports president, drafts content	4	t	2026-06-15 18:38:55.625401+02	2026-06-28 23:55:22.997594+02	t	R11	{}
R13	chamber_member	Regular industry chamber member (read-only most content)	7	t	2026-06-28 23:55:22.997594+02	2026-06-28 23:55:22.997594+02	t	R11	{}
\.


--
-- Data for Name: sessions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.sessions (session_id, user_id, refresh_token_hash, device_label, user_agent, ip_address, issued_at, last_used_at, expires_at, revoked_at, revoked_reason, metadata) FROM stdin;
63	1	a5455c9fe4d54695ae41a355dd549b386a015b24fe03acfbe70aca441e2c8517	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-13 08:32:26.91617+02	2026-08-13 08:32:26.916172+02	2026-09-12 08:32:26.916148+02	\N	\N	{}
1	1	dadd8a8a8c34f6b2b9c139998213e3d0dffd4565e81cf7ca590e06eabd2b3840	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 09:38:50.60338+02	2026-08-11 09:38:50.603381+02	2026-09-10 09:38:50.603363+02	2026-08-11 09:52:50.664861+02	rotated	{}
2	1	912b30dd8de478f38ecde6ddc6d021355d5b661225fc3345073906b232745688	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 09:52:50.66516+02	2026-08-11 09:52:50.665163+02	2026-09-10 09:52:50.665121+02	2026-08-11 10:06:50.735217+02	rotated	{}
3	1	024f3f999a9ad349f4a925a503ee3c4fc473f55b7376332379df700fd335d138	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 10:06:50.735398+02	2026-08-11 10:06:50.735402+02	2026-09-10 10:06:50.735368+02	2026-08-11 10:20:50.781283+02	rotated	{}
4	1	490159f8f1512d954704db3ab922a3ab1e67fcc784fa44de80fb3bcd882f8919	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 10:20:50.781325+02	2026-08-11 10:20:50.781325+02	2026-09-10 10:20:50.781319+02	2026-08-11 10:34:51.756553+02	rotated	{}
5	1	98dcc09c7fe3c886ba8f8fa181f0bf922187f4566d6768b0ad54cbf5ea14e5dd	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 10:34:51.756727+02	2026-08-11 10:34:51.756729+02	2026-09-10 10:34:51.7567+02	2026-08-11 10:49:23.841894+02	rotated	{}
6	1	28d88d273ed2d06c17bda21af2ca6fc8816867a2cf8a3351d0f3f1fa04912deb	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 10:49:23.842072+02	2026-08-11 10:49:23.842074+02	2026-09-10 10:49:23.842019+02	2026-08-11 11:03:24.602405+02	rotated	{}
7	1	8f7dc88e25f8e53f76a882139b2c510158ea6a60006d461c7edc8659e45ece18	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 11:03:24.602579+02	2026-08-11 11:03:24.602581+02	2026-09-10 11:03:24.602549+02	2026-08-11 11:17:25.245769+02	rotated	{}
8	1	3d70c8e0e4df6f6e8b3aa3ceee538f9f466528be8c8b44f1ea518b16352c2b35	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 11:17:25.245935+02	2026-08-11 11:17:25.245937+02	2026-09-10 11:17:25.245909+02	2026-08-11 11:31:25.930295+02	rotated	{}
9	1	6134cd309c225c3af9304a019955a56ea9c926ded45ee6c32a3242667cd0fc79	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 11:31:25.930534+02	2026-08-11 11:31:25.930536+02	2026-09-10 11:31:25.930503+02	2026-08-11 11:45:26.017532+02	rotated	{}
10	1	f5b3fd063c7a2e8a5f6632d19c3e48fba5b80d4a35fb5fb8b00cc045b1dc56ae	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 11:45:26.017731+02	2026-08-11 11:45:26.017733+02	2026-09-10 11:45:26.0177+02	2026-08-11 12:12:09.897849+02	rotated	{}
11	1	f1aceb414b535921abd82619141ba8fac4763a3237292f746c0c6d3c3cd0d0c5	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 12:12:09.898088+02	2026-08-11 12:12:09.89809+02	2026-09-10 12:12:09.898055+02	2026-08-11 12:26:09.960876+02	rotated	{}
12	1	d0a6810306803e2a3a9c075d716e78888f915c29f46835d013e334be35cc00ad	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 12:26:09.961075+02	2026-08-11 12:26:09.961077+02	2026-09-10 12:26:09.961041+02	2026-08-11 12:40:10.645814+02	rotated	{}
13	1	cd5e260973fe0f0dfaa80770fd0e220eca31b54fdf93cca7c1b1073346113133	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 12:40:10.64587+02	2026-08-11 12:40:10.64587+02	2026-09-10 12:40:10.645863+02	2026-08-11 12:54:11.148051+02	rotated	{}
14	1	8c35fd597b7f64efc747d5ca44355f5336490eb95d1651902a822254b2b54a98	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 12:54:11.148215+02	2026-08-11 12:54:11.148217+02	2026-09-10 12:54:11.148189+02	2026-08-11 13:08:11.184729+02	rotated	{}
15	1	3ca97a2e9f83dd5d51b641692b7c9f8ce6afef49d53df71c60fef36866f7f8b6	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 13:08:11.184774+02	2026-08-11 13:08:11.184775+02	2026-09-10 13:08:11.184767+02	2026-08-11 13:22:12.026618+02	rotated	{}
16	1	5fb64e8aee022d39b95ab30208e2c69dac9566debb2b05eb795c31fedecc44fe	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 13:22:12.026821+02	2026-08-11 13:22:12.026825+02	2026-09-10 13:22:12.026788+02	2026-08-11 13:36:12.564834+02	rotated	{}
17	1	bab7d443bb7787e176854a4cc0b5308759f78873e3b06c755a1ab4ee745a113f	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 13:36:12.565057+02	2026-08-11 13:36:12.565059+02	2026-09-10 13:36:12.565027+02	2026-08-11 13:50:12.614388+02	rotated	{}
18	1	258a080c55cf4853ca197f3255662b3a1df6f508fd72af4c9cbcb81953e9779f	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 13:50:12.614813+02	2026-08-11 13:50:12.614817+02	2026-09-10 13:50:12.614755+02	2026-08-11 14:04:12.677439+02	rotated	{}
19	1	406612712e4e5085326da01eda283d1b1b65ae6206f0102b28053e2bdd70be0c	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 14:04:12.677595+02	2026-08-11 14:04:12.677597+02	2026-09-10 14:04:12.67757+02	2026-08-11 14:18:13.199474+02	rotated	{}
20	1	25585d85671d8cb05e02780f1b83df8654f2d6f119aee0d97ef31687ada61f62	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 14:18:13.199627+02	2026-08-11 14:18:13.199629+02	2026-09-10 14:18:13.1996+02	2026-08-11 14:32:13.379681+02	rotated	{}
21	1	b367a1b2376e25dee07865f37e2cbc95f3477e55aa6b6287959523715d4c55ec	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 14:32:13.379854+02	2026-08-11 14:32:13.379856+02	2026-09-10 14:32:13.379824+02	2026-08-11 14:46:13.44845+02	rotated	{}
22	1	ccc0b0202e7b9f41f1829b5dc2770ca62070e04ab1b2f0c77cb43c0ecc6d9e60	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 14:46:13.448668+02	2026-08-11 14:46:13.448671+02	2026-09-10 14:46:13.448629+02	2026-08-11 15:00:13.678458+02	rotated	{}
23	1	e32b13c4e3ab01edd2fb7fbd9cbafaaeb6563096a78c937c5c7b923ae2f20b70	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 15:00:13.67869+02	2026-08-11 15:00:13.678694+02	2026-09-10 15:00:13.678652+02	2026-08-11 15:14:13.738019+02	rotated	{}
24	1	cf8b31112248b3c3288f82a725f2ef5e410b47e4f4fe737ac2aa7077344fe015	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 15:14:13.738195+02	2026-08-11 15:14:13.738197+02	2026-09-10 15:14:13.738168+02	2026-08-11 19:48:57.342947+02	rotated	{}
25	1	276c90c6f6713d4691271f5b20e7113b1b9318a03d7eaf4bf5434aee848245f0	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 19:48:57.343195+02	2026-08-11 19:48:57.343199+02	2026-09-10 19:48:57.343152+02	2026-08-11 20:02:57.449205+02	rotated	{}
26	1	1d18cc30e723c1a99e6fad142645e7cc1d95124fa6159e162cb3a539bc250a07	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 20:02:57.44932+02	2026-08-11 20:02:57.449321+02	2026-09-10 20:02:57.449302+02	2026-08-11 20:16:57.495592+02	rotated	{}
27	1	f12324a1d7028cde91349dad2dab777656d4f8527548d4ef07bc84d16930f181	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 20:16:57.495743+02	2026-08-11 20:16:57.495745+02	2026-09-10 20:16:57.495717+02	2026-08-11 20:30:57.561363+02	rotated	{}
28	1	cda451057c02c03dd3f079ec300f65bb5113ae6df01ea157a0c32029167fd705	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 20:30:57.561537+02	2026-08-11 20:30:57.56154+02	2026-09-10 20:30:57.561508+02	2026-08-11 20:44:58.3395+02	rotated	{}
29	1	2eae5242a1c9386c6c40cb042da14e463d9191d595bd425ee0b5f59973191308	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 20:44:58.339606+02	2026-08-11 20:44:58.339607+02	2026-09-10 20:44:58.339594+02	2026-08-11 20:58:58.369437+02	rotated	{}
30	1	1c30555754e861b1f754b94b3e554ed64a4476b66e594c4a0231145497ee2a2e	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 20:58:58.369593+02	2026-08-11 20:58:58.369595+02	2026-09-10 20:58:58.369568+02	2026-08-11 21:12:58.425152+02	rotated	{}
31	1	d1e9a211008cfcf43fa0b34b74383985e9433bc16b37fbd679dfe69f4de79e99	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 21:12:58.425366+02	2026-08-11 21:12:58.425368+02	2026-09-10 21:12:58.425324+02	2026-08-11 21:26:58.487069+02	rotated	{}
32	1	bb8ac52a485a17e0d0b65e18cabb4f82732f290bc72486f3aacd99bdc255f1f4	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 21:26:58.487297+02	2026-08-11 21:26:58.487299+02	2026-09-10 21:26:58.487267+02	2026-08-11 21:40:58.559005+02	rotated	{}
33	1	d6737d0a1a7dc18c1277399fc5709716cad0228c9edd4485fc1b2a3a2a4e204e	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 21:40:58.559296+02	2026-08-11 21:40:58.559299+02	2026-09-10 21:40:58.559251+02	2026-08-11 21:54:58.637016+02	rotated	{}
36	1	6ad3d21077f13b54f9431810bd6c1407a6b50197530e86a631df95b687233134	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 22:22:58.78053+02	2026-08-11 22:22:58.780533+02	2026-09-10 22:22:58.780495+02	2026-08-11 22:36:58.855542+02	rotated	{}
64	1	3ed5265e83d3bedeca095f9c826033c5c72e01be185f5526649f8ecd840acc72	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 00:38:49.024764+02	2026-08-15 00:38:49.024765+02	2026-09-14 00:38:49.024721+02	2026-08-15 00:47:49.119171+02	rotated	{}
37	1	373d0ea9172be6d0b5869ddf77388c35df2f4c38f4c55a537143f2bf3823c04b	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 22:36:58.855761+02	2026-08-11 22:36:58.855765+02	2026-09-10 22:36:58.85572+02	2026-08-11 22:50:58.92406+02	rotated	{}
41	1	06d5a52954cc6c9129c70bec306b336f89503c5f1bfc94e1dabd6a0fc197e2da	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 07:04:14.567638+02	2026-08-12 07:04:14.567639+02	2026-09-11 07:04:14.567622+02	2026-08-12 07:18:14.604252+02	rotated	{}
67	1	b4883a9fb01065ac3335197bdec66fe62bebe1c08aa88d699180e2661a35d9ae	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 01:15:50.100152+02	2026-08-15 01:15:50.100154+02	2026-09-14 01:15:50.100103+02	2026-08-15 01:29:50.150731+02	rotated	{}
45	1	684cc7a40f37393f40ff75c4f9cce1ac8cd5f43a436aa06b382c7170d543de10	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 08:28:43.763425+02	2026-08-12 08:28:43.763427+02	2026-09-11 08:28:43.763407+02	2026-08-12 08:42:43.864106+02	rotated	{}
49	1	6af4c81859c5b0bef850e5930e28cc4cc241a9b59be949012ba4a8b74751c30c	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 10:13:17.614357+02	2026-08-12 10:13:17.614359+02	2026-09-11 10:13:17.614325+02	2026-08-12 10:27:22.217972+02	rotated	{}
69	1	913ae4155201c90d52daccace0929fb90c0c59e6df3ee6af9281b3d10b2bab46	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 01:43:50.168462+02	2026-08-15 01:43:50.168462+02	2026-09-14 01:43:50.168454+02	2026-08-15 01:57:50.198448+02	rotated	{}
71	1	92dfe707b14da758154337a731a98588cbfea763447fb4e94e1a54119c2b20b6	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 02:11:50.239984+02	2026-08-15 02:11:50.239985+02	2026-09-14 02:11:50.239969+02	2026-08-15 02:25:50.285025+02	rotated	{}
73	1	2f4354bc6028e7db942764883fbfb130cffd3b1ba96c31d81c506ffb7bbe976d	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 02:39:50.790799+02	2026-08-15 02:39:50.790801+02	2026-09-14 02:39:50.790766+02	2026-08-15 02:53:51.045627+02	rotated	{}
75	1	1e80c32ff48648ea4ea26be4e2351f356ab878f449f53cde3330849226db5313	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 03:07:51.918701+02	2026-08-15 03:07:51.918703+02	2026-09-14 03:07:51.918674+02	2026-08-15 03:21:52.326113+02	rotated	{}
77	1	bf45cfe90aedbcdabec6b14e78d60e847a7a1f5bbb47ca6d3272504184e28175	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 03:35:52.453557+02	2026-08-15 03:35:52.453559+02	2026-09-14 03:35:52.453532+02	2026-08-15 03:49:52.711191+02	rotated	{}
79	1	f6154cd64336ad3148779293682d2f736f1af09d20c9b39ec006424cf3eac547	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 04:03:52.968137+02	2026-08-15 04:03:52.968138+02	2026-09-14 04:03:52.968113+02	2026-08-15 04:17:53.202429+02	rotated	{}
111	1	3e7b05a267fcaa505e18f7b5494cdb5fb74c657cca64ed1fbc2cb0392b6fd0bc	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 12:09:48.712194+02	2026-08-15 12:09:48.712196+02	2026-09-14 12:09:48.712173+02	2026-08-15 12:23:48.751366+02	rotated	{}
113	1	3c385b236b5f5207850b04285bd5b5da5e218fbee9d17af1b9693d9809a5420c	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 12:37:49.243002+02	2026-08-15 12:37:49.243003+02	2026-09-14 12:37:49.242995+02	2026-08-15 12:51:49.86162+02	rotated	{}
115	1	1d2b7738fae8db133173aa3254f54fa52fe9da347fc3a5975811371d9f0ea647	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 13:05:49.937536+02	2026-08-15 13:05:49.937537+02	2026-09-14 13:05:49.937508+02	2026-08-15 14:45:32.918727+02	rotated	{}
117	1	aa6e8bd45245dab3e2cce69ebaaa693647f9c266b439cbea37590ffb933d3a9e	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 15:48:23.1014+02	2026-08-15 15:48:23.1014+02	2026-09-14 15:48:23.101391+02	2026-08-15 16:02:23.564422+02	rotated	{}
119	1	47248e001a8afd076d740ee1ada49c080c032be4c680d85bfd48a5e1e6849790	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 16:16:23.792767+02	2026-08-15 16:16:23.792769+02	2026-09-14 16:16:23.792736+02	2026-08-15 17:08:29.674064+02	rotated	{}
121	1	41388cf996ccbab21b6836666c52a47857301e506bdf2c679de6b6a2f53ec2fa	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 17:59:49.901825+02	2026-08-15 17:59:49.901827+02	2026-09-14 17:59:49.901792+02	\N	\N	{}
34	1	b664d69b0b011dcd13a7ab2bd2d6f94b73c53fb40f308d9063414c85004f04cd	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 21:54:58.637236+02	2026-08-11 21:54:58.63724+02	2026-09-10 21:54:58.637197+02	2026-08-11 22:08:58.700868+02	rotated	{}
35	1	9125f59ec2ed93734c6003c0a20b661c66537b98ca741953350cd1de4a346e55	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 22:08:58.701104+02	2026-08-11 22:08:58.701106+02	2026-09-10 22:08:58.701072+02	2026-08-11 22:22:58.780313+02	rotated	{}
65	1	47c15e1573a85f18fdd05cc9ab792b5d648d9f937c07093b7e7fe578e0ad2c10	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 00:47:49.119315+02	2026-08-15 00:47:49.119316+02	2026-09-14 00:47:49.119297+02	2026-08-15 01:01:50.038241+02	rotated	{}
39	1	a257d8e2253be8870adb1b8f27e27ba267a0abbd08f9494dca83b7e5bce0574f	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 05:50:47.483753+02	2026-08-12 05:50:47.483757+02	2026-09-11 05:50:47.483708+02	2026-08-12 06:34:24.987893+02	rotated	{}
43	1	521e7e7794c25a80a8621496b7c5f2fd5645b53ba4e23e839c3d85fc0ccf98a0	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 08:00:04.617041+02	2026-08-12 08:00:04.617044+02	2026-09-11 08:00:04.61701+02	2026-08-12 08:20:49.641138+02	rotated	{}
66	1	5c428119f83865699abb0263b107d376dc3f9be02a61c0074dde665a68e8186b	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 01:01:50.038428+02	2026-08-15 01:01:50.038433+02	2026-09-14 01:01:50.038391+02	2026-08-15 01:15:50.099969+02	rotated	{}
46	1	fe9cd08bede34f946e39c22d0f006b3da8b98def89679c6fb970fe0b94ccdb8d	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 08:42:43.864346+02	2026-08-12 08:42:43.864348+02	2026-09-11 08:42:43.864303+02	2026-08-12 09:45:16.982943+02	rotated	{}
50	1	569ea081e28c0575a7d35e6a75b1a5349d2810dedc8857ed77f5d2e0c479b998	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 10:27:22.218138+02	2026-08-12 10:27:22.21814+02	2026-09-11 10:27:22.218111+02	2026-08-12 10:41:22.564458+02	rotated	{}
68	1	57c94805203c2b1e79d238492aa4b47a00cd6f5a7b1eb19e74b14b5f96394ebf	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 01:29:50.15089+02	2026-08-15 01:29:50.15089+02	2026-09-14 01:29:50.150883+02	2026-08-15 01:43:50.168389+02	rotated	{}
70	1	9238dc63cea86648512d915684b2ad612d8f33ae779ad4db5f14e26b8d06d173	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 01:57:50.198595+02	2026-08-15 01:57:50.198597+02	2026-09-14 01:57:50.198569+02	2026-08-15 02:11:50.239889+02	rotated	{}
72	1	db4093c36a2d5e1bb2db460864fa793b353c41a105fe957727158fcd206ec89c	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 02:25:50.285169+02	2026-08-15 02:25:50.285171+02	2026-09-14 02:25:50.285142+02	2026-08-15 02:39:50.790584+02	rotated	{}
74	1	46efc830357dab5cb929653472f21272ffda7de95c0a53b736abf0789ac6e4c7	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 02:53:51.045776+02	2026-08-15 02:53:51.045777+02	2026-09-14 02:53:51.04575+02	2026-08-15 03:07:51.918543+02	rotated	{}
76	1	6bb6bdd823b0353df043433744a7c2c595831f8ac9852e6b20dd7ef0deefe648	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 03:21:52.327201+02	2026-08-15 03:21:52.327206+02	2026-09-14 03:21:52.327141+02	2026-08-15 03:35:52.453413+02	rotated	{}
78	1	5c52fb0b48b8f1773490fdf788d4ce9a6f2a30c22dd3483cdaa6d4797f525759	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 03:49:52.711425+02	2026-08-15 03:49:52.711427+02	2026-09-14 03:49:52.711381+02	2026-08-15 04:03:52.967992+02	rotated	{}
80	1	44fdcbf6439bf2c37749062b2189c7617299ece98f7197a62491e0f3f7e30222	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 04:17:53.202618+02	2026-08-15 04:17:53.20262+02	2026-09-14 04:17:53.202587+02	2026-08-15 04:31:53.478095+02	rotated	{}
112	1	449bb275902344ba49c6a7fada94cf690c84c5f955601b4e398d6786e8421a57	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 12:23:48.751507+02	2026-08-15 12:23:48.751508+02	2026-09-14 12:23:48.751485+02	2026-08-15 12:37:49.242959+02	rotated	{}
114	1	112701430157f866a699838b17be2b2e4aeb105ba3f6cd5a739679742613dc29	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 12:51:49.861816+02	2026-08-15 12:51:49.861818+02	2026-09-14 12:51:49.861786+02	2026-08-15 13:05:49.937346+02	rotated	{}
116	1	33c8930085facbefc892a22640f1ab9f22a1112de68ed9b572eb697f8815d757	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 14:45:32.918794+02	2026-08-15 14:45:32.918795+02	2026-09-14 14:45:32.918785+02	2026-08-15 15:48:23.101336+02	rotated	{}
118	1	2a9c0b46fa15ffef260ce9f6ef296c77298bab023f0e63b6f9794752de501113	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 16:02:23.564645+02	2026-08-15 16:02:23.564648+02	2026-09-14 16:02:23.564618+02	2026-08-15 16:16:23.792361+02	rotated	{}
120	1	9e5bb87ee75af4bb3e0900e1b4b9e02f1d8c593cd80b37daed0ae03ef4e2920a	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 17:08:29.674241+02	2026-08-15 17:08:29.674243+02	2026-09-14 17:08:29.674214+02	2026-08-15 17:59:49.901633+02	rotated	{}
38	1	78700cce2ee7baa3e6a868a019fd42cbd28edf9634916d1aaad32a08852a5af0	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-11 22:50:58.924265+02	2026-08-11 22:50:58.924267+02	2026-09-10 22:50:58.924233+02	2026-08-12 05:50:47.483448+02	rotated	{}
81	1	ca9d541f8a803db38e47463fd31d5ae8a5cff67f0327d7ccccc98b5bda2a895a	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 04:31:53.478263+02	2026-08-15 04:31:53.478265+02	2026-09-14 04:31:53.478233+02	2026-08-15 04:45:53.751028+02	rotated	{}
42	1	855e0249b76aa4c044a45e281618a5eedd3ded4976eda72240590195aafca644	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 07:18:14.60432+02	2026-08-12 07:18:14.60432+02	2026-09-11 07:18:14.604309+02	2026-08-12 08:00:04.616864+02	rotated	{}
48	1	c8ca0ba1df5ebd133c34e2bc32d505b05c08cca8a523c97ed6dd95aa1e23e53a	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 09:59:17.054003+02	2026-08-12 09:59:17.054007+02	2026-09-11 09:59:17.053961+02	2026-08-12 10:13:17.614177+02	rotated	{}
83	1	53f9d018b2ace212679b6cf44d9d2e03251964ce2c23ebe28aa381481950da82	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 04:59:53.992171+02	2026-08-15 04:59:53.992172+02	2026-09-14 04:59:53.992138+02	2026-08-15 05:13:54.209633+02	rotated	{}
85	1	8d66f387f1d83c85e2dab874357db4747c87dbfb09c0fd336a74221213f1784e	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 05:27:54.457557+02	2026-08-15 05:27:54.457559+02	2026-09-14 05:27:54.457532+02	2026-08-15 05:41:54.675565+02	rotated	{}
87	1	6526ca849b8ba3c6fac3c7f6eb5052941e7a5e2f283d5ae4a0cda7d4107f2d66	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 05:55:55.489273+02	2026-08-15 05:55:55.489275+02	2026-09-14 05:55:55.489248+02	2026-08-15 06:09:55.692703+02	rotated	{}
89	1	91499812cab52946b21e147b6fdd817d995fadb590f3cb3d8ba66855a34a631e	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 07:01:39.006806+02	2026-08-15 07:01:39.006807+02	2026-09-14 07:01:39.00678+02	2026-08-15 07:15:39.804925+02	rotated	{}
91	1	630d043aa91fa19680716e5be2823f63e0e86fd1aad65193a7ba46f01835a32d	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 07:29:39.999314+02	2026-08-15 07:29:39.999316+02	2026-09-14 07:29:39.999279+02	2026-08-15 07:43:40.166235+02	rotated	{}
93	1	914a9e415671705a73007b5b5423bc2266b821ccebd1989a9233c46590afb390	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 07:57:40.261232+02	2026-08-15 07:57:40.261233+02	2026-09-14 07:57:40.261204+02	2026-08-15 08:11:40.304388+02	rotated	{}
95	1	e0e1906b7e3b8a9570092f646c82b95af1a591835ba45e7f2e794c818cb65614	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 08:25:40.361716+02	2026-08-15 08:25:40.361717+02	2026-09-14 08:25:40.361703+02	2026-08-15 08:39:41.253616+02	rotated	{}
97	1	9a8bbc26bd25076916394452d75ae77b12e39749a9766f6e9d29b03072bed2c8	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 08:53:41.306563+02	2026-08-15 08:53:41.306564+02	2026-09-14 08:53:41.306544+02	2026-08-15 09:07:41.349768+02	rotated	{}
99	1	276c77cb3ae6aebd165a3dfae55d3e1fd676a47fe9e7dbd384ad238e28cebd37	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 09:21:41.397584+02	2026-08-15 09:21:41.397586+02	2026-09-14 09:21:41.397557+02	2026-08-15 09:35:41.451264+02	rotated	{}
101	1	4c4133a0d7b0c57db7501c58445f16e8af59a8c08828b111847a4f4917f351f0	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 09:49:41.504615+02	2026-08-15 09:49:41.504616+02	2026-09-14 09:49:41.504592+02	2026-08-15 10:07:09.722341+02	rotated	{}
103	1	da609a7f2ebb96ea78137852830682f2205b955d7806a392f8db1d03bf4cfefc	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 10:21:09.85312+02	2026-08-15 10:21:09.853122+02	2026-09-14 10:21:09.853085+02	2026-08-15 10:35:09.948599+02	rotated	{}
105	1	15a4918b34ce355b4752188cc014197d3d6baaec89f831413c4e3d9fad052538	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 10:45:46.331858+02	2026-08-15 10:45:46.331862+02	2026-09-14 10:45:46.331805+02	2026-08-15 10:59:46.573174+02	rotated	{}
106	1	33fa08f65db1f65322d836f2fcd70ee355031edf451375ce047b4d3214244906	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 10:59:46.575564+02	2026-08-15 10:59:46.575566+02	2026-09-14 10:59:46.575513+02	2026-08-15 11:13:46.668633+02	rotated	{}
108	1	1c2e14ce8715f9513c9b84280a61ae4bc1008af80293a98ea8500921a36c2131	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 11:27:47.665128+02	2026-08-15 11:27:47.665129+02	2026-09-14 11:27:47.665122+02	2026-08-15 11:41:47.893464+02	rotated	{}
110	1	bfd19cf9949d1e27fde6a5edd2d517086dcb4a3fa82ca98e792de67e2b8ff8a1	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 11:55:48.673357+02	2026-08-15 11:55:48.67336+02	2026-09-14 11:55:48.673331+02	2026-08-15 12:09:48.712073+02	rotated	{}
62	1	88b08c78b75a2e366efd1fa8f624fd8bf56335412e763684e61cdeaf9c04b4d3	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 19:27:58.176725+02	2026-08-12 19:27:58.176729+02	2026-09-11 19:27:58.17669+02	2026-08-13 08:32:26.916034+02	rotated	{}
40	1	6935cf1212d41beab357e5b77caf95f4df521f8cb4f42eac4accce63cb7e996e	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 06:34:24.988258+02	2026-08-12 06:34:24.98826+02	2026-09-11 06:34:24.988229+02	2026-08-12 07:04:14.567528+02	rotated	{}
44	1	1c890b26cea71caf37663b38a40be039831d093885cda30e3d4454bad9069226	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 08:20:49.641401+02	2026-08-12 08:20:49.641403+02	2026-09-11 08:20:49.641362+02	2026-08-12 08:28:43.763323+02	rotated	{}
82	1	746852fe0d4ef6f3c972be09492ca0cb95d144cf6354ffac4f5b6c7ec418c998	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 04:45:53.751499+02	2026-08-15 04:45:53.751502+02	2026-09-14 04:45:53.751443+02	2026-08-15 04:59:53.992059+02	rotated	{}
47	1	fd1b0c4963b174e9c151641a4975bbae59106302b8b500db19112b70d8e82b93	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 09:45:16.983091+02	2026-08-12 09:45:16.983093+02	2026-09-11 09:45:16.983066+02	2026-08-12 09:59:17.053785+02	rotated	{}
51	1	6efde91670e9080e081e24fab8dad210a57be75c4a9a57a116627a31012e3c9e	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 10:41:22.564635+02	2026-08-12 10:41:22.564638+02	2026-09-11 10:41:22.564603+02	2026-08-12 12:06:58.242379+02	rotated	{}
84	1	a62577f9555669250d61b1298e45cf1c9fee51b9fa6574cee01c9f75ec292806	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 05:13:54.209835+02	2026-08-15 05:13:54.209839+02	2026-09-14 05:13:54.20978+02	2026-08-15 05:27:54.457409+02	rotated	{}
52	1	b9d8ec8516433213f4d5c1ebeaf3222512211264653555f1d349b80a8e0b10e3	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 12:06:58.242532+02	2026-08-12 12:06:58.242534+02	2026-09-11 12:06:58.242505+02	2026-08-12 12:20:58.305737+02	rotated	{}
53	1	652f824d3ad542d9d4209898d60a4bb97910ce08af30a08f2aa39333716cfeb2	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 12:20:58.305962+02	2026-08-12 12:20:58.305965+02	2026-09-11 12:20:58.305925+02	2026-08-12 12:35:22.449515+02	rotated	{}
86	1	c3e12c474fc41c24b96bd511e05c43b56bdd5f8abf59e185685e8619701061e4	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 05:41:54.675616+02	2026-08-15 05:41:54.675617+02	2026-09-14 05:41:54.675609+02	2026-08-15 05:55:55.489122+02	rotated	{}
54	1	9357fd49567fe01d0f765d3ae2b90303bc7dbe49b6260afb31c80bb7565e523e	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 12:35:22.449676+02	2026-08-12 12:35:22.449678+02	2026-09-11 12:35:22.44965+02	2026-08-12 15:57:43.606351+02	rotated	{}
55	1	67431491022f1e2e7ec481df01ff038318d8735766687a6c93c8275f3f3cd427	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 15:57:43.606555+02	2026-08-12 15:57:43.606558+02	2026-09-11 15:57:43.606522+02	2026-08-12 16:47:21.413096+02	rotated	{}
88	1	b53c88ca70d5331ef769cae68ae0aa9399af408fa92f81580e59a492f287b4d8	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 06:09:55.692921+02	2026-08-15 06:09:55.692923+02	2026-09-14 06:09:55.692888+02	2026-08-15 07:01:39.006638+02	rotated	{}
56	1	b7f983549e28c05cd44eb923fb4f4aec6f97531fa36f89bd2440af62d9ca6ea2	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 16:47:21.413262+02	2026-08-12 16:47:21.413263+02	2026-09-11 16:47:21.413236+02	2026-08-12 17:01:21.474234+02	rotated	{}
57	1	e3179971bdab771ac10e22685b752dba1693be854f9f8225679b1bebeab21f2f	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 17:01:21.47439+02	2026-08-12 17:01:21.474391+02	2026-09-11 17:01:21.474363+02	2026-08-12 17:30:40.922747+02	rotated	{}
90	1	a3deb2ffd6d918d487930a393603ac18e2ed59a0af6d220e8436ab583934499a	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 07:15:39.807793+02	2026-08-15 07:15:39.807797+02	2026-09-14 07:15:39.807734+02	2026-08-15 07:29:39.998105+02	rotated	{}
58	1	6be8a6791a3e5739efa22646eb0bde5e2fc5b529efca4228962545fe213b3dda	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 17:30:40.922901+02	2026-08-12 17:30:40.922903+02	2026-09-11 17:30:40.922875+02	2026-08-12 17:50:03.852776+02	rotated	{}
59	1	fcff8e846149bf4b2cdc3efb808e55cec7b23ae335e4951f2405f335c3685188	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 17:50:03.852988+02	2026-08-12 17:50:03.85299+02	2026-09-11 17:50:03.852957+02	2026-08-12 18:04:05.637606+02	rotated	{}
92	1	5b8cffbfa2b52a309f0e900f276683d89410aa0b96017af0ee87bce567ce557b	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 07:43:40.168906+02	2026-08-15 07:43:40.168908+02	2026-09-14 07:43:40.168871+02	2026-08-15 07:57:40.261071+02	rotated	{}
60	1	08db891c2fbdc26113855dcfacb7bffd308ea91a7f40a87ea3b2ba0a600ca4c4	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 18:04:05.637817+02	2026-08-12 18:04:05.637819+02	2026-09-11 18:04:05.637749+02	2026-08-12 19:13:57.809873+02	rotated	{}
61	1	8e4a0be33fc5d5d02c493428222559c18b759f0137ee4e6accab460c95a758c5	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-12 19:13:57.810009+02	2026-08-12 19:13:57.81001+02	2026-09-11 19:13:57.809986+02	2026-08-12 19:27:58.176507+02	rotated	{}
94	1	068c7c518911c73f52fb0d2ece3f204f748e5034ea20bd6c9fca175eca076f81	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 08:11:40.304537+02	2026-08-15 08:11:40.304539+02	2026-09-14 08:11:40.304512+02	2026-08-15 08:25:40.361617+02	rotated	{}
96	1	2270680c9c13c5350a3e23766711a5998a7044a6f04756d5b4fd33f8c661f7ca	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 08:39:41.253863+02	2026-08-15 08:39:41.253867+02	2026-09-14 08:39:41.253824+02	2026-08-15 08:53:41.306435+02	rotated	{}
98	1	f6215ebafbf04c48d20d87764db6bdf75ff02f2e515c269c972da2ee43b07ab9	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 09:07:41.350139+02	2026-08-15 09:07:41.350141+02	2026-09-14 09:07:41.350109+02	2026-08-15 09:21:41.397428+02	rotated	{}
100	1	357aad894185fae8c79f7914037d281a5f2b1ebf4fae2527825a860bfef42aa4	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 09:35:41.451571+02	2026-08-15 09:35:41.451573+02	2026-09-14 09:35:41.451545+02	2026-08-15 09:49:41.504479+02	rotated	{}
102	1	501a2df032fe248da46aa4e85a014952d69b77cb186ea5e58d05b3db4cd9a915	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 10:07:09.722476+02	2026-08-15 10:07:09.722478+02	2026-09-14 10:07:09.722453+02	2026-08-15 10:21:09.851343+02	rotated	{}
104	1	dd1cbdb992fb6e74fefcda0d1f2f0ba5423e52f7c5bad9a3866d85d8c7be3772	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 10:35:09.950619+02	2026-08-15 10:35:09.950624+02	2026-09-14 10:35:09.950487+02	2026-08-15 10:45:46.330494+02	rotated	{}
107	1	61c80d27547d57dbda94a8e4cc5f0799c46441ca206495e7bc2bff89f5a8d240	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 11:13:46.668698+02	2026-08-15 11:13:46.668699+02	2026-09-14 11:13:46.668688+02	2026-08-15 11:27:47.665081+02	rotated	{}
109	1	af013ca2085918f9bed20ea5e3497164ac9c64e7d19008491fcadffdedaa8833	\N	Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Firefox/153.0	127.0.0.1	2026-08-15 11:41:47.893641+02	2026-08-15 11:41:47.893642+02	2026-09-14 11:41:47.893623+02	2026-08-15 11:55:48.673224+02	rotated	{}
\.


--
-- Data for Name: sms_campaign_recipients; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.sms_campaign_recipients (recipient_id, campaign_id, phone_number, status, error_message, external_message_id, credits_used, sent_at, delivered_at, created_at) FROM stdin;
\.


--
-- Data for Name: sms_campaigns; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.sms_campaigns (campaign_id, name, message_body, segment_count, sender_user_id, sender_name_cached, total_recipients, total_sent, total_delivered, total_failed, credits_used, cost_estimate_rwf, status, sent_at, completed_at, metadata, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: translations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.translations (translation_id, entity_type, entity_id, locale, field_name, translated_value, updated_at, updated_by_user_id) FROM stdin;
\.


--
-- Data for Name: user_activity; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.user_activity (activity_id, user_id, activity_type, description, ip_address, metadata, occurred_at) FROM stdin;
\.


--
-- Name: accounts_info_info_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.accounts_info_info_id_seq', 4, true);


--
-- Name: accounts_user_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.accounts_user_id_seq', 12, true);


--
-- Name: audit_logs_log_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.audit_logs_log_id_seq', 121, true);


--
-- Name: clusters_cluster_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.clusters_cluster_id_seq', 5, true);


--
-- Name: employment_timeline_timeline_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.employment_timeline_timeline_id_seq', 1, false);


--
-- Name: login_attempts_attempt_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.login_attempts_attempt_id_seq', 2, true);


--
-- Name: otp_codes_otp_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.otp_codes_otp_id_seq', 1, false);


--
-- Name: password_resets_reset_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.password_resets_reset_id_seq', 1, false);


--
-- Name: privileges_privilege_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.privileges_privilege_id_seq', 34, true);


--
-- Name: profile_photos_photo_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.profile_photos_photo_id_seq', 1, false);


--
-- Name: role_privileges_rp_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.role_privileges_rp_id_seq', 141, true);


--
-- Name: sessions_session_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.sessions_session_id_seq', 121, true);


--
-- Name: sms_campaign_recipients_recipient_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.sms_campaign_recipients_recipient_id_seq', 1, false);


--
-- Name: sms_campaigns_campaign_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.sms_campaigns_campaign_id_seq', 1, false);


--
-- Name: translations_translation_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.translations_translation_id_seq', 1, false);


--
-- Name: user_activity_activity_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.user_activity_activity_id_seq', 1, false);


--
-- Name: accounts accounts_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_email_key UNIQUE (email);


--
-- Name: accounts_info accounts_info_account_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts_info
    ADD CONSTRAINT accounts_info_account_id_key UNIQUE (account_id);


--
-- Name: accounts_info accounts_info_nid_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts_info
    ADD CONSTRAINT accounts_info_nid_number_key UNIQUE (nid_number);


--
-- Name: accounts_info accounts_info_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts_info
    ADD CONSTRAINT accounts_info_pkey PRIMARY KEY (info_id);


--
-- Name: accounts accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (user_id);


--
-- Name: accounts accounts_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_username_key UNIQUE (username);


--
-- Name: alembic_version alembic_version_pkc; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alembic_version
    ADD CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (log_id);


--
-- Name: clusters clusters_cluster_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clusters
    ADD CONSTRAINT clusters_cluster_name_key UNIQUE (cluster_name);


--
-- Name: clusters clusters_cluster_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clusters
    ADD CONSTRAINT clusters_cluster_slug_key UNIQUE (cluster_slug);


--
-- Name: clusters clusters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clusters
    ADD CONSTRAINT clusters_pkey PRIMARY KEY (cluster_id);


--
-- Name: departments departments_department_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_department_name_key UNIQUE (department_name);


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (department_code);


--
-- Name: employment_timeline employment_timeline_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employment_timeline
    ADD CONSTRAINT employment_timeline_pkey PRIMARY KEY (timeline_id);


--
-- Name: login_attempts login_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_attempts
    ADD CONSTRAINT login_attempts_pkey PRIMARY KEY (attempt_id);


--
-- Name: otp_codes otp_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.otp_codes
    ADD CONSTRAINT otp_codes_pkey PRIMARY KEY (otp_id);


--
-- Name: password_resets password_resets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_resets
    ADD CONSTRAINT password_resets_pkey PRIMARY KEY (reset_id);


--
-- Name: password_resets password_resets_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_resets
    ADD CONSTRAINT password_resets_token_hash_key UNIQUE (token_hash);


--
-- Name: positions positions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.positions
    ADD CONSTRAINT positions_pkey PRIMARY KEY (position_code);


--
-- Name: privileges privileges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.privileges
    ADD CONSTRAINT privileges_pkey PRIMARY KEY (privilege_id);


--
-- Name: privileges privileges_privilege_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.privileges
    ADD CONSTRAINT privileges_privilege_name_key UNIQUE (privilege_name);


--
-- Name: profile_photos profile_photos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_photos
    ADD CONSTRAINT profile_photos_pkey PRIMARY KEY (photo_id);


--
-- Name: role_privileges role_privileges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_privileges
    ADD CONSTRAINT role_privileges_pkey PRIMARY KEY (rp_id);


--
-- Name: role_privileges role_privileges_role_code_privilege_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_privileges
    ADD CONSTRAINT role_privileges_role_code_privilege_id_key UNIQUE (role_code, privilege_id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (role_code);


--
-- Name: roles roles_role_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_role_name_key UNIQUE (role_name);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (session_id);


--
-- Name: sessions sessions_refresh_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_refresh_token_hash_key UNIQUE (refresh_token_hash);


--
-- Name: sms_campaign_recipients sms_campaign_recipients_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sms_campaign_recipients
    ADD CONSTRAINT sms_campaign_recipients_pkey PRIMARY KEY (recipient_id);


--
-- Name: sms_campaigns sms_campaigns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sms_campaigns
    ADD CONSTRAINT sms_campaigns_pkey PRIMARY KEY (campaign_id);


--
-- Name: translations translations_entity_type_entity_id_locale_field_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.translations
    ADD CONSTRAINT translations_entity_type_entity_id_locale_field_name_key UNIQUE (entity_type, entity_id, locale, field_name);


--
-- Name: translations translations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.translations
    ADD CONSTRAINT translations_pkey PRIMARY KEY (translation_id);


--
-- Name: user_activity user_activity_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_activity
    ADD CONSTRAINT user_activity_pkey PRIMARY KEY (activity_id);


--
-- Name: idx_accounts_department; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_department ON public.accounts USING btree (department_code);


--
-- Name: idx_accounts_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_email ON public.accounts USING btree (email);


--
-- Name: idx_accounts_info_nid; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_info_nid ON public.accounts_info USING btree (nid_number);


--
-- Name: idx_accounts_locked; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_locked ON public.accounts USING btree (locked_until) WHERE (locked_until IS NOT NULL);


--
-- Name: idx_accounts_metadata; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_metadata ON public.accounts USING gin (metadata);


--
-- Name: idx_accounts_position; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_position ON public.accounts USING btree (position_code);


--
-- Name: idx_accounts_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_public ON public.accounts USING btree (is_public_visible) WHERE (is_public_visible = true);


--
-- Name: idx_accounts_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_role ON public.accounts USING btree (role_code);


--
-- Name: idx_accounts_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_status ON public.accounts USING btree (status);


--
-- Name: idx_accounts_username; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_accounts_username ON public.accounts USING btree (username);


--
-- Name: idx_audit_action_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_action_time ON public.audit_logs USING btree (action_type, occurred_at DESC);


--
-- Name: idx_audit_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_entity ON public.audit_logs USING btree (entity_type, entity_id);


--
-- Name: idx_audit_metadata; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_metadata ON public.audit_logs USING gin (metadata);


--
-- Name: idx_audit_user_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_user_time ON public.audit_logs USING btree (user_id, occurred_at DESC);


--
-- Name: idx_clusters_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clusters_active ON public.clusters USING btree (is_active);


--
-- Name: idx_departments_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_departments_active ON public.departments USING btree (is_active);


--
-- Name: idx_departments_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_departments_parent ON public.departments USING btree (parent_department_code);


--
-- Name: idx_login_attempts_email_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_login_attempts_email_time ON public.login_attempts USING btree (email, attempted_at DESC);


--
-- Name: idx_login_attempts_ip_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_login_attempts_ip_time ON public.login_attempts USING btree (ip_address, attempted_at DESC);


--
-- Name: idx_login_attempts_user_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_login_attempts_user_time ON public.login_attempts USING btree (user_id, attempted_at DESC) WHERE (user_id IS NOT NULL);


--
-- Name: idx_one_active_photo_per_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_one_active_photo_per_user ON public.profile_photos USING btree (user_id) WHERE (is_active = true);


--
-- Name: idx_otp_expires; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_otp_expires ON public.otp_codes USING btree (expires_at);


--
-- Name: idx_otp_user_purpose; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_otp_user_purpose ON public.otp_codes USING btree (user_id, purpose) WHERE (consumed_at IS NULL);


--
-- Name: idx_password_resets_expires; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_password_resets_expires ON public.password_resets USING btree (expires_at);


--
-- Name: idx_password_resets_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_password_resets_user ON public.password_resets USING btree (user_id);


--
-- Name: idx_photos_user_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_photos_user_active ON public.profile_photos USING btree (user_id) WHERE (is_active = true);


--
-- Name: idx_positions_department; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_positions_department ON public.positions USING btree (default_department_code);


--
-- Name: idx_positions_hierarchy; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_positions_hierarchy ON public.positions USING btree (hierarchy_level);


--
-- Name: idx_positions_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_positions_status ON public.positions USING btree (position_status);


--
-- Name: idx_privileges_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_privileges_category ON public.privileges USING btree (category);


--
-- Name: idx_role_privileges_privilege; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_role_privileges_privilege ON public.role_privileges USING btree (privilege_id);


--
-- Name: idx_role_privileges_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_role_privileges_role ON public.role_privileges USING btree (role_code);


--
-- Name: idx_role_privileges_role_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_role_privileges_role_code ON public.role_privileges USING btree (role_code);


--
-- Name: idx_roles_hierarchy; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_roles_hierarchy ON public.roles USING btree (hierarchy_level);


--
-- Name: idx_roles_is_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_roles_is_active ON public.roles USING btree (is_active) WHERE (is_active = true);


--
-- Name: idx_roles_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_roles_parent ON public.roles USING btree (parent_role_code) WHERE (parent_role_code IS NOT NULL);


--
-- Name: idx_sessions_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_active ON public.sessions USING btree (user_id, expires_at) WHERE (revoked_at IS NULL);


--
-- Name: idx_sessions_expires; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_expires ON public.sessions USING btree (expires_at);


--
-- Name: idx_sessions_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_user ON public.sessions USING btree (user_id);


--
-- Name: idx_sms_campaigns_sender; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sms_campaigns_sender ON public.sms_campaigns USING btree (sender_user_id, created_at DESC);


--
-- Name: idx_sms_campaigns_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sms_campaigns_status ON public.sms_campaigns USING btree (status, created_at DESC);


--
-- Name: idx_sms_recipients_campaign_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sms_recipients_campaign_status ON public.sms_campaign_recipients USING btree (campaign_id, status);


--
-- Name: idx_sms_recipients_phone; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sms_recipients_phone ON public.sms_campaign_recipients USING btree (phone_number);


--
-- Name: idx_timeline_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_timeline_active ON public.employment_timeline USING btree (user_id) WHERE (ended_at IS NULL);


--
-- Name: idx_timeline_position; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_timeline_position ON public.employment_timeline USING btree (position_code);


--
-- Name: idx_timeline_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_timeline_user ON public.employment_timeline USING btree (user_id, started_at DESC);


--
-- Name: idx_translations_lookup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_translations_lookup ON public.translations USING btree (entity_type, entity_id, locale);


--
-- Name: idx_user_activity_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_activity_type ON public.user_activity USING btree (activity_type, occurred_at DESC);


--
-- Name: idx_user_activity_user_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_activity_user_time ON public.user_activity USING btree (user_id, occurred_at DESC);


--
-- Name: accounts set_timestamp_accounts; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_timestamp_accounts BEFORE UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: accounts_info set_timestamp_accounts_info; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_timestamp_accounts_info BEFORE UPDATE ON public.accounts_info FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: clusters set_timestamp_clusters; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_timestamp_clusters BEFORE UPDATE ON public.clusters FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: departments set_timestamp_departments; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_timestamp_departments BEFORE UPDATE ON public.departments FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: positions set_timestamp_positions; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_timestamp_positions BEFORE UPDATE ON public.positions FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: roles set_timestamp_roles; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_timestamp_roles BEFORE UPDATE ON public.roles FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: translations set_timestamp_translations; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_timestamp_translations BEFORE UPDATE ON public.translations FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: accounts trg_accounts_stamp_timestamps; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_accounts_stamp_timestamps BEFORE INSERT OR UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION public.trigger_stamp_timestamps();


--
-- Name: roles trg_roles_stamp_timestamps; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_roles_stamp_timestamps BEFORE INSERT OR UPDATE ON public.roles FOR EACH ROW EXECUTE FUNCTION public.trigger_stamp_timestamps();


--
-- Name: sms_campaigns trg_sms_campaigns_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_sms_campaigns_updated_at BEFORE UPDATE ON public.sms_campaigns FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();


--
-- Name: accounts accounts_deactivated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_deactivated_by_user_id_fkey FOREIGN KEY (deactivated_by_user_id) REFERENCES public.accounts(user_id) ON DELETE SET NULL;


--
-- Name: accounts accounts_department_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_department_code_fkey FOREIGN KEY (department_code) REFERENCES public.departments(department_code) ON DELETE SET NULL;


--
-- Name: accounts_info accounts_info_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts_info
    ADD CONSTRAINT accounts_info_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(user_id) ON DELETE CASCADE;


--
-- Name: accounts accounts_position_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_position_code_fkey FOREIGN KEY (position_code) REFERENCES public.positions(position_code) ON DELETE SET NULL;


--
-- Name: accounts accounts_role_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_role_code_fkey FOREIGN KEY (role_code) REFERENCES public.roles(role_code) ON DELETE RESTRICT;


--
-- Name: audit_logs audit_logs_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(session_id) ON DELETE SET NULL;


--
-- Name: audit_logs audit_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.accounts(user_id) ON DELETE SET NULL;


--
-- Name: departments departments_parent_department_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_parent_department_code_fkey FOREIGN KEY (parent_department_code) REFERENCES public.departments(department_code) ON DELETE SET NULL;


--
-- Name: employment_timeline employment_timeline_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employment_timeline
    ADD CONSTRAINT employment_timeline_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.accounts(user_id) ON DELETE SET NULL;


--
-- Name: employment_timeline employment_timeline_department_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employment_timeline
    ADD CONSTRAINT employment_timeline_department_code_fkey FOREIGN KEY (department_code) REFERENCES public.departments(department_code) ON DELETE RESTRICT;


--
-- Name: employment_timeline employment_timeline_position_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employment_timeline
    ADD CONSTRAINT employment_timeline_position_code_fkey FOREIGN KEY (position_code) REFERENCES public.positions(position_code) ON DELETE RESTRICT;


--
-- Name: employment_timeline employment_timeline_role_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employment_timeline
    ADD CONSTRAINT employment_timeline_role_code_fkey FOREIGN KEY (role_code) REFERENCES public.roles(role_code) ON DELETE RESTRICT;


--
-- Name: employment_timeline employment_timeline_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employment_timeline
    ADD CONSTRAINT employment_timeline_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.accounts(user_id) ON DELETE CASCADE;


--
-- Name: clusters fk_clusters_leader; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clusters
    ADD CONSTRAINT fk_clusters_leader FOREIGN KEY (cluster_leader_user_id) REFERENCES public.accounts(user_id) ON DELETE SET NULL;


--
-- Name: role_privileges fk_role_privileges_grantor; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_privileges
    ADD CONSTRAINT fk_role_privileges_grantor FOREIGN KEY (granted_by_user_id) REFERENCES public.accounts(user_id) ON DELETE SET NULL;


--
-- Name: login_attempts login_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_attempts
    ADD CONSTRAINT login_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.accounts(user_id) ON DELETE SET NULL;


--
-- Name: otp_codes otp_codes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.otp_codes
    ADD CONSTRAINT otp_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.accounts(user_id) ON DELETE CASCADE;


--
-- Name: password_resets password_resets_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_resets
    ADD CONSTRAINT password_resets_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.accounts(user_id) ON DELETE CASCADE;


--
-- Name: positions positions_default_department_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.positions
    ADD CONSTRAINT positions_default_department_code_fkey FOREIGN KEY (default_department_code) REFERENCES public.departments(department_code) ON DELETE SET NULL;


--
-- Name: positions positions_default_role_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.positions
    ADD CONSTRAINT positions_default_role_code_fkey FOREIGN KEY (default_role_code) REFERENCES public.roles(role_code) ON DELETE SET NULL;


--
-- Name: profile_photos profile_photos_uploaded_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_photos
    ADD CONSTRAINT profile_photos_uploaded_by_user_id_fkey FOREIGN KEY (uploaded_by_user_id) REFERENCES public.accounts(user_id) ON DELETE SET NULL;


--
-- Name: profile_photos profile_photos_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_photos
    ADD CONSTRAINT profile_photos_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.accounts(user_id) ON DELETE CASCADE;


--
-- Name: role_privileges role_privileges_privilege_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_privileges
    ADD CONSTRAINT role_privileges_privilege_id_fkey FOREIGN KEY (privilege_id) REFERENCES public.privileges(privilege_id) ON DELETE CASCADE;


--
-- Name: role_privileges role_privileges_role_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_privileges
    ADD CONSTRAINT role_privileges_role_code_fkey FOREIGN KEY (role_code) REFERENCES public.roles(role_code) ON DELETE CASCADE;


--
-- Name: roles roles_parent_role_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_parent_role_code_fkey FOREIGN KEY (parent_role_code) REFERENCES public.roles(role_code) ON DELETE SET NULL;


--
-- Name: sessions sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.accounts(user_id) ON DELETE CASCADE;


--
-- Name: sms_campaign_recipients sms_campaign_recipients_campaign_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sms_campaign_recipients
    ADD CONSTRAINT sms_campaign_recipients_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.sms_campaigns(campaign_id) ON DELETE CASCADE;


--
-- Name: sms_campaigns sms_campaigns_sender_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sms_campaigns
    ADD CONSTRAINT sms_campaigns_sender_user_id_fkey FOREIGN KEY (sender_user_id) REFERENCES public.accounts(user_id) ON DELETE RESTRICT;


--
-- Name: translations translations_updated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.translations
    ADD CONSTRAINT translations_updated_by_user_id_fkey FOREIGN KEY (updated_by_user_id) REFERENCES public.accounts(user_id) ON DELETE SET NULL;


--
-- Name: user_activity user_activity_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_activity
    ADD CONSTRAINT user_activity_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.accounts(user_id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict b9iUe7RKBdMKBgeBkueTgszxnMi95sGWYlb4I8WgttQxKRtlDH0lCg4WpUnTmrz

