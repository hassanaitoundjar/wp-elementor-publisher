<?php
/**
 * Plugin Name: WP Elementor Bridge
 * Description: REST API endpoint to set Elementor page data (_elementor_data) from external tools.
 * Version: 1.0.0
 * Requires at least: 5.9
 * Requires PHP: 7.4
 * Author: WPEP
 * License: MIT
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Register the REST API route on init.
 */
add_action( 'rest_api_init', function () {
    register_rest_route( 'elementor-bridge/v1', '/update-page', array(
        'methods'             => 'POST',
        'callback'            => 'wpep_bridge_update_page',
        'permission_callback' => 'wpep_bridge_permission_check',
        'args'                => array(
            'post_id' => array(
                'required'          => true,
                'type'              => 'integer',
                'sanitize_callback' => 'absint',
                'validate_callback' => function ( $value ) {
                    return is_numeric( $value ) && intval( $value ) > 0;
                },
            ),
            'elementor_data' => array(
                'required'          => true,
                'type'              => 'string',
                'validate_callback' => 'wpep_bridge_validate_elementor_data',
            ),
        ),
    ) );
} );

/**
 * Permission check: user must be authenticated and able to edit the specific page.
 */
function wpep_bridge_permission_check( WP_REST_Request $request ) {
    // Must be logged in (Application Passwords handle this)
    if ( ! is_user_logged_in() ) {
        return new WP_Error(
            'rest_not_logged_in',
            'Authentication required.',
            array( 'status' => 401 )
        );
    }

    // Must have general page editing capability
    if ( ! current_user_can( 'edit_pages' ) ) {
        return new WP_Error(
            'rest_forbidden',
            'You do not have permission to edit pages.',
            array( 'status' => 403 )
        );
    }

    // Check the specific post
    $post_id = $request->get_param( 'post_id' );
    if ( $post_id ) {
        $post = get_post( absint( $post_id ) );
        if ( ! $post ) {
            return new WP_Error(
                'rest_post_not_found',
                'Page not found.',
                array( 'status' => 404 )
            );
        }

        if ( $post->post_type !== 'page' ) {
            return new WP_Error(
                'rest_invalid_post_type',
                'The specified post is not a page.',
                array( 'status' => 400 )
            );
        }

        if ( ! current_user_can( 'edit_post', $post->ID ) ) {
            return new WP_Error(
                'rest_cannot_edit',
                'You do not have permission to edit this page.',
                array( 'status' => 403 )
            );
        }
    }

    return true;
}

/**
 * Validate the Elementor data JSON structure.
 *
 * Checks:
 * 1. Valid JSON
 * 2. Top-level is an array
 * 3. Each element has 'id' and 'elType' fields
 */
function wpep_bridge_validate_elementor_data( $value ) {
    $data = json_decode( $value, true );

    if ( json_last_error() !== JSON_ERROR_NONE ) {
        return new WP_Error(
            'invalid_json',
            'elementor_data must be valid JSON: ' . json_last_error_msg(),
            array( 'status' => 400 )
        );
    }

    if ( ! is_array( $data ) ) {
        return new WP_Error(
            'invalid_structure',
            'elementor_data must be a JSON array.',
            array( 'status' => 400 )
        );
    }

    // Validate each top-level element
    foreach ( $data as $index => $element ) {
        if ( ! is_array( $element ) ) {
            return new WP_Error(
                'invalid_element',
                sprintf( 'Element at index %d must be an object.', $index ),
                array( 'status' => 400 )
            );
        }
        if ( empty( $element['id'] ) ) {
            return new WP_Error(
                'missing_id',
                sprintf( 'Element at index %d is missing required field "id".', $index ),
                array( 'status' => 400 )
            );
        }
        if ( empty( $element['elType'] ) ) {
            return new WP_Error(
                'missing_eltype',
                sprintf( 'Element at index %d is missing required field "elType".', $index ),
                array( 'status' => 400 )
            );
        }
    }

    return true;
}

/**
 * Handle the update-page request.
 */
function wpep_bridge_update_page( WP_REST_Request $request ) {
    $post_id        = absint( $request->get_param( 'post_id' ) );
    $elementor_data = $request->get_param( 'elementor_data' );

    // Verify Elementor is active
    if ( ! defined( 'ELEMENTOR_VERSION' ) ) {
        return new WP_Error(
            'elementor_not_active',
            'Elementor is not active on this site.',
            array( 'status' => 400 )
        );
    }

    // Get the installed Elementor version
    $elementor_version = defined( 'ELEMENTOR_VERSION' ) ? ELEMENTOR_VERSION : '3.0.0';

    // Update Elementor meta fields
    update_post_meta( $post_id, '_elementor_data', wp_slash( $elementor_data ) );
    update_post_meta( $post_id, '_elementor_edit_mode', 'builder' );
    update_post_meta( $post_id, '_elementor_version', $elementor_version );
    update_post_meta( $post_id, '_elementor_template_type', 'wp-page' );

    // Set the page template to Elementor's full-width or header/footer template
    update_post_meta( $post_id, '_wp_page_template', 'elementor_header_footer' );

    // Clear Elementor's CSS cache for this post
    if ( class_exists( '\Elementor\Plugin' ) ) {
        try {
            $css_file = \Elementor\Core\Files\CSS\Post::create( $post_id );
            if ( $css_file ) {
                $css_file->delete();
            }

            // Also try clearing the global cache
            if ( isset( \Elementor\Plugin::$instance->files_manager ) ) {
                \Elementor\Plugin::$instance->files_manager->clear_cache();
            }
        } catch ( \Exception $e ) {
            // Cache clearing is best-effort; don't fail the request
        }
    }

    return new WP_REST_Response( array(
        'status'            => 'success',
        'post_id'           => $post_id,
        'elementor_version' => $elementor_version,
        'message'           => 'Elementor data updated successfully.',
    ), 200 );
}
