package com.prontogo.e2e;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Describes one automated test case. The same ID is used in the code, the report tables and the RTM. */
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface Atc {
    enum Kind { POSITIVE, NEGATIVE, BOUNDARY, EXCEPTION }

    /** e.g. "ATC-38" */
    String id();

    /** Requirement IDs, e.g. "M2-FE-1" = Module 2, FE-1. Other parts of the system use the feature name. */
    String[] req();

    /** Use case or feature. */
    String feature();

    Kind kind();

    String objective();

    /** Test input or condition. */
    String input();

    String expected();
}
