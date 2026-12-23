import uuid
from django.conf import settings
from django.db import models


class AgentSession(models.Model):
    """
    Persisted state for the requirement-gathering PC builder agent (Blueprint Phase 4).
    Stores structured requirements (with confirmed/inferred/unknown/not_applicable status),
    clarification history, latest validated build, and bounded execution counters.
    """

    STATUS_COLLECTING = 'collecting'
    STATUS_CLARIFYING = 'clarifying'
    STATUS_AWAITING_CONFIRMATION = 'awaiting_confirmation'
    STATUS_COMPLETED = 'completed'
    STATUS_LIMIT_REACHED = 'limit_reached'

    STATUS_CHOICES = [
        (STATUS_COLLECTING, 'Collecting Requirements'),
        (STATUS_CLARIFYING, 'Awaiting Clarification'),
        (STATUS_AWAITING_CONFIRMATION, 'Awaiting Confirmation'),
        (STATUS_COMPLETED, 'Build Proposed'),
        (STATUS_LIMIT_REACHED, 'Limit Reached'),
    ]

    session_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='agent_sessions',
    )
    session_key = models.CharField(max_length=120, blank=True, default='', db_index=True)
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default=STATUS_COLLECTING, db_index=True)
    requirements = models.JSONField(default=dict, blank=True)
    pending_clarifications = models.JSONField(default=list, blank=True)
    answered_clarifications = models.JSONField(default=list, blank=True)
    proposed_build = models.JSONField(default=dict, blank=True)
    compatibility_report = models.JSONField(default=dict, blank=True)
    conversation_log = models.JSONField(default=list, blank=True)
    turn_count = models.PositiveIntegerField(default=0)
    tool_call_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return f'AgentSession({self.session_id}, {self.status})'


class AgentToolTrace(models.Model):
    """Audit trace for every allow-listed (or blocked) tool call made during an AgentSession."""

    STATUS_OK = 'ok'
    STATUS_ERROR = 'error'
    STATUS_BLOCKED = 'blocked'

    STATUS_CHOICES = [
        (STATUS_OK, 'OK'),
        (STATUS_ERROR, 'Error'),
        (STATUS_BLOCKED, 'Blocked'),
    ]

    session = models.ForeignKey(AgentSession, on_delete=models.CASCADE, related_name='tool_traces')
    turn_number = models.PositiveIntegerField(default=1)
    tool_name = models.CharField(max_length=64, db_index=True)
    arguments = models.JSONField(default=dict, blank=True)
    result_summary = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default=STATUS_OK)
    error_code = models.CharField(max_length=64, blank=True, default='')
    duration_ms = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['turn_number', 'id']

    def __str__(self):
        return f'{self.tool_name} ({self.status}) [turn {self.turn_number}]'
