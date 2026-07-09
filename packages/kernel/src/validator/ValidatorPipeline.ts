import { Command, ExecutionContext, AuthorizationContext, PolicyDecision } from '@sovr/protocol';

export interface ValidationResult {
  success: boolean;
  identity?: AuthorizationContext;
  policyDecision?: PolicyDecision;
  error?: {
    code: string;
    message: string;
  };
}



export interface IIdentityProvider {
  getIdentity(actorId: string): Promise<AuthorizationContext | null>;
}

export interface IPolicyEngine {
  evaluate(command: Command, identity: AuthorizationContext): Promise<PolicyDecision>;
}

export class ValidatorPipeline {
  constructor(
    private policyEngine?: IPolicyEngine,
    private identityProvider?: IIdentityProvider
  ) {}

  async executeGates(command: Command): Promise<ValidationResult> {
    // Gate 1: IdentityVerify
    const identityResult = await this.verifyIdentity(command);
    if (!identityResult.success) {
      return { success: false, error: identityResult.error };
    }

    // Gate 2: CapabilityCheck
    const capabilityResult = await this.checkCapability(command, identityResult.identity!);
    if (!capabilityResult.success) {
      return { success: false, error: capabilityResult.error };
    }

    // Gate 3: ScopeValidate
    const scopeResult = await this.validateScope(command, identityResult.identity!);
    if (!scopeResult.success) {
      return { success: false, error: scopeResult.error };
    }

    // Gate 4: PolicyEvaluate
    const policyResult = await this.evaluatePolicy(command, identityResult.identity!);
    if (!policyResult.success) {
      return { success: false, error: policyResult.error };
    }

    return {
      success: true,
      identity: identityResult.identity,
      policyDecision: policyResult.policyDecision
    };
  }

  
  private async verifyIdentity(command: Command) {
    if (!command.actorId) {
      return { success: false, error: { code: 'IDENTITY_REQUIRED', message: 'Actor ID is required' } };
    }
    
    if (this.identityProvider) {
      const identity = await this.identityProvider.getIdentity(command.actorId);
      if (!identity) {
        return { success: false, error: { code: 'IDENTITY_NOT_FOUND', message: `Identity ${command.actorId} not found` } };
      }
      return { success: true, identity };
    }
    
    // Stub fallback
    return { success: true, identity: { actorId: command.actorId, trustTier: 1, capabilities: ['*'] } };
  }


  
  private async checkCapability(command: Command, identity: AuthorizationContext) {
    if (identity.capabilities.includes('*')) {
      return { success: true };
    }
    if (!identity.capabilities.includes(command.name)) {
      return { success: false, error: { code: 'CAPABILITY_MISSING', message: `Missing required capability ${command.name}` } };
    }
    return { success: true };
  }


  private async validateScope(command: Command, identity: AuthorizationContext): Promise<ValidationResult> {
    // Stub implementation
    return { success: true };
  }

  
  private async evaluatePolicy(command: Command, identity: AuthorizationContext) {
    if (this.policyEngine) {
      const decision = await this.policyEngine.evaluate(command, identity);
      if (decision.status === 'DENY') {
        return { success: false, error: { code: 'POLICY_DENIED', message: decision.reason || 'Policy denied' } };
      }
      return { success: true, policyDecision: decision };
    }
    // Stub fallback
    return { success: true, policyDecision: { decisionId: 'pd-123', status: 'ALLOW' as const } };
  }

}
